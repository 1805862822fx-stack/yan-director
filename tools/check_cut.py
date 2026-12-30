"""Local picture timing and audio packet comparison. Only opens files named by the caller."""
import argparse
import json
from fractions import Fraction
from pathlib import Path
import hashlib
import subprocess
import sys


def probe(path, *args):
    local = Path(path).resolve(strict=True)
    if not local.is_file():
        raise ValueError("需要本地视频文件")
    command = ["ffprobe", "-v", "error", "-protocol_whitelist", "file", *args,
               "-of", "json", "-i", str(local)]
    out = subprocess.run(command, capture_output=True, timeout=600, check=False)
    if out.returncode or out.stderr.strip():
        raise ValueError("ffprobe 无法完整读取文件，请在本机检查媒体和解码器")
    return json.loads(out.stdout)


def timing(rows, timebase, rate):
    """Count presentation timestamps that miss the rational grid by over one tick."""
    tick = Fraction(timebase)
    fps = Fraction(rate)
    if tick <= 0 or fps <= 0 or not rows:
        raise ValueError("缺帧、时间基准或帧率无效")
    pts = [int(row["best_effort_timestamp"]) for row in rows]
    width = 1 / (tick * fps)
    bad = [i for i, value in enumerate(pts)
           if (i and value <= pts[i-1]) or abs(value - pts[0] - width*i) > 1]
    return {"frames": len(pts), "start_seconds": str(pts[0]*tick),
            "off_grid": len(bad), "first_off_grid": bad[:12]}


def audio_fingerprint(packets, tracks):
    # Hash payload hashes with timestamps, stream order and basic audio properties.
    order = {t["index"]: i for i, t in enumerate(tracks)}
    h = hashlib.sha256()
    def add(fields):
        h.update(json.dumps(fields, separators=(",", ":")).encode("utf8")+b"\n")
    for t in tracks:
        add([t[k] for k in ("codec_name", "channels", "sample_rate", "time_base")])
    counts = [0]*len(tracks)
    for pkt in packets:
        n = order[pkt["stream_index"]]
        stamp = pkt["data_hash"]
        if not stamp.startswith("SHA256:"):
            raise ValueError("缺少音频数据摘要")
        add([n, int(pkt["pts"]), int(pkt["duration"]), stamp])
        counts[n] += 1
    if any(c == 0 for c in counts):
        raise ValueError("存在没有数据包的音轨")
    return h.hexdigest() if tracks else None


def measure(file):
    streams = probe(file, "-show_streams", "-show_entries",
                    "stream=index,codec_type,codec_name,width,height,avg_frame_rate,time_base,channels,sample_rate")["streams"]
    video = [s for s in streams if s["codec_type"] == "video"]
    audio = [s for s in streams if s["codec_type"] == "audio"]
    if len(video) != 1:
        raise ValueError("仅支持单视频流的审片文件")
    v = video[0]
    frames = probe(file, "-select_streams", "v:0", "-show_frames",
                   "-show_entries", "frame=best_effort_timestamp")["frames"]
    packets = probe(file, "-select_streams", "a", "-show_packets", "-show_data_hash", "sha256",
                    "-show_entries", "packet=stream_index,pts,duration,data_hash")["packets"] if audio else []
    return {"width": v["width"], "height": v["height"], "fps": str(Fraction(v["avg_frame_rate"])),
            "audio_tracks": len(audio), "audio_sha256": audio_fingerprint(packets, audio),
            **timing(frames, v["time_base"], v["avg_frame_rate"])}


def assess(observed, expected, same_audio=False):
    if not observed:
        raise ValueError("没有测量结果")
    bad = []
    for i, row in enumerate(observed, 1):
        fields = [k for k, v in expected.items() if str(row[k]) != str(v)]
        if row["off_grid"]:
            fields.append("off_grid")
        if same_audio and (not row["audio_sha256"] or row["audio_sha256"] != observed[0]["audio_sha256"]):
            fields.append("audio_sha256")
        if fields:
            bad.append({"file": i, "mismatch": fields})
    return {"status": "CHECK" if bad else "MATCH" if expected or same_audio else "INFO",
            "mismatches": bad, "measured": observed, "expected": expected, "same_audio": same_audio}


def main():
    parser = argparse.ArgumentParser(description="核帧与同声轨分版对照，不读取工程路径。")
    parser.add_argument("files", nargs="+")
    parser.add_argument("--fps", type=Fraction)
    for name in ("frames", "width", "height", "audio-tracks"):
        parser.add_argument("--"+name, type=int)
    parser.add_argument("--same-audio", action="store_true", help="各文件所有音轨数据包与第一份一致")
    args = parser.parse_args()
    if args.same_audio and len(args.files) < 2:
        parser.error("对照至少需要两个文件")
    expected = {k: str(v) if k == "fps" else v for k, v in vars(args).items()
                if k not in ("files", "same_audio") and v is not None}
    try:
        result = assess([measure(p) for p in args.files], expected, args.same_audio)
    except (ValueError, OSError, KeyError, IndexError, TypeError, ZeroDivisionError, subprocess.TimeoutExpired) as exc:
        print("UNAVAILABLE · 不能完成检查。请核实 ffprobe、媒体与时间戳。", type(exc).__name__, file=sys.stderr)
        return 1
    print(json.dumps(result, indent=2))
    return 2 if result["mismatches"] else 0


if __name__ == "__main__":
    sys.exit(main())
