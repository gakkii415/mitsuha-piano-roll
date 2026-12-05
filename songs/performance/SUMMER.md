# Summer

作曲は久石譲。お手本は Yujeong が 2024 年 9 月 5 日に演奏したピアノ独奏です。

映像・録音・打鍵記録の出典は [Yonghyun Kim ほか、PianoVAM v1.2](https://huggingface.co/datasets/PianoVAM/PianoVAM_v1/tree/bf69587774aa67d034664eed8f27fde33d7943ac) の収録番号 96、`2024-09-05_20-46-25`。公開元はデータセットを [Creative Commons Attribution-NonCommercial 4.0 International](https://creativecommons.org/licenses/by-nc/4.0/) で提供しています。このライセンス表記はデータセット由来の資料に適用されます。

`summer.mp4` は鍵盤と手元を切り出し、同時録音の WAV と組み合わせて圧縮したものです。撮影用の札が映る冒頭 2.5 秒を映像と録音から切り、すべての打鍵時刻も同じ 2.5 秒だけ早めました。`summer.json` の音高と時刻はピアノが記録した値で、バーの長さには鍵盤から指を離すまでの時間を使っています。左右の目安には動画からの手の推定を使用し、未判定の 32 音は同じ音型と前後の演奏から補いました。

- [演奏者と曲の登録情報](https://huggingface.co/datasets/PianoVAM/PianoVAM_v1/blob/bf69587774aa67d034664eed8f27fde33d7943ac/metadata.json)
- [手元の元映像](https://huggingface.co/datasets/PianoVAM/PianoVAM_v1/blob/bf69587774aa67d034664eed8f27fde33d7943ac/Video/2024-09-05_20-46-25.mp4)
- [同時録音](https://huggingface.co/datasets/PianoVAM/PianoVAM_v1/blob/bf69587774aa67d034664eed8f27fde33d7943ac/Audio/2024-09-05_20-46-25.wav)
- [打鍵時刻と左右の推定](https://huggingface.co/datasets/PianoVAM/PianoVAM_v1/blob/bf69587774aa67d034664eed8f27fde33d7943ac/Fingering/2024-09-05_20-46-25.tsv)
