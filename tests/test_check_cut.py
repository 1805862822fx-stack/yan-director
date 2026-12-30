import unittest
from tools.check_cut import timing, audio_fingerprint, assess


class CutTest(unittest.TestCase):
    def test_fractional_rate(self):
        rows = [{"best_effort_timestamp": i*1001+50} for i in range(240)]
        self.assertEqual(timing(rows,"1/24000","24000/1001")["off_grid"],0)
        rows[53]["best_effort_timestamp"] -= 1001
        self.assertEqual(timing(rows,"1/24000","24000/1001")["first_off_grid"], [53])

    def test_grid_and_frame_loss(self):
        rows = [{"best_effort_timestamp": round(i*1000/24)} for i in range(120)]
        self.assertEqual(timing(rows,"1/1000",24)["off_grid"],0)
        del rows[80]
        self.assertEqual(timing(rows,"1/1000",24)["off_grid"],39)

    def test_unavailable(self):
        with self.assertRaises(ValueError):
            timing([],"1/24",24)
        with self.assertRaises(KeyError):
            timing([{}],"1/24",24)
        with self.assertRaises(ValueError):
            timing([{"best_effort_timestamp":0}],"1/24",0)

    def test_packet_timing_and_payload(self):
        a = dict(index=1, codec_name="aac", channels=2, sample_rate="48000", time_base="1/48000")
        pkt = dict(stream_index=1, data_hash="SHA256:"+"0"*64, pts=0,duration=1024)
        x = audio_fingerprint([pkt],[a])
        self.assertEqual(x,audio_fingerprint([pkt.copy()],[a.copy()]))
        for change in [dict(pts=1),dict(duration=1019),dict(data_hash="SHA256:"+"1"*64)]:
            self.assertNotEqual(x,audio_fingerprint([{**pkt,**change}],[a]))
        with self.assertRaises(ValueError):
            audio_fingerprint([],[a])

    def test_no_baseline_no_pass(self):
        row=dict(fps="24", frames=100, off_grid=0, audio_sha256=None)
        self.assertEqual(assess([row],{})["status"],"INFO")
        self.assertEqual(assess([row],{"frames":100})["status"],"MATCH")
        self.assertEqual(assess([row],{"frames":101})["status"],"CHECK")
        self.assertEqual(assess([row,row],{},True)["status"],"CHECK")
        self.assertEqual(assess([dict(row,off_grid=1)],{})["status"],"CHECK")
