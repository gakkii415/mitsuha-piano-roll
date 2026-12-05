# 花に亡霊

作曲は n-buna、原曲はヨルシカ。お手本は [PianiCast のピアノ独奏](https://www.youtube.com/watch?v=soLq4DuKfDQ) です。[演奏者による楽譜の案内](https://www.mymusic5.com/pianicast/75988) と同じ演奏です。動画は YouTube が配信します。

音符の出典は Hayeon Bang, Eunjin Choi, Megan Finch, Seungheon Doh, Seolhee Lee, Gyeong-Hoon Lee, Juhan Nam, “PIAST: A Multimodal Piano Dataset with Audio, Symbolic and Text”, 2024。[論文](https://aclanthology.org/2024.nlp4musa-1.2/)・[プロジェクトと利用条件](https://github.com/Hayeonbang/PIAST)・[この動画から採譜したMIDI](https://huggingface.co/datasets/Hayeonbang/PIAST/blob/main/piast_yt/midi/soLq4DuKfDQ.mid)。音符データにはプロジェクト指定の [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) が適用されます。

公開MIDIの piano トラックを動画の秒に変換しました。曲中のテンポ変化を反映し、小節の頭をそろえる際に付加された480ティック（0.5秒）を引いています。最初の打鍵は約8.08秒です。演奏者自身が公開した[同じ演奏の映像](https://www.bilibili.com/video/BV18d4y1c73b/)でも、冒頭・中盤・終盤の鍵盤と音の並びを照合しました。

譜面は録音からの自動採譜です。残響やペダルのため、音の終わりや装飾音の判定には誤差があります。左右の表示は同時に弾く音の幅と前後の動きから推定した練習用の分担です。ペダルで響き続ける音は、片手で次の鍵盤に届くように、押す時刻を保ったままバーの末尾を短くしています。2分18秒の低音で短く重なった下のオクターブ1音は、片手で届くように省いています。melody フラグはデータセットの抽出した旋律を、実演で同じ高さが鳴る時刻に照合したものです。
