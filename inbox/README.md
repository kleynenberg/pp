# Demultiplexing Encrypted Camera Telemetry

Passive 802.11 monitor-mode analysis of encrypted smart-camera traffic:
four-stream demultiplexing (TLS/CTRL, VIDEO BURST [1420B], AUDIO/UDP [VBR],
STUN/RTCP), byte-level entropy, and MCP/SSE/MQTT integration.

## Contents

- `demultiplexing_encrypted_camera_telemetry.pdf` — compiled paper (19 pages, single-column A4)
- `demultiplexing_encrypted_camera_telemetry.tex` — full LaTeX source

## Recompiling

The source uses Tectonic with Noto Sans via `fontspec` (`Path = fonts/`).

1. Install Tectonic: https://tectonic-typesetting.github.io
2. Create a `fonts/` directory next to the `.tex` file and place these six
   Noto fonts (Regular/Bold/Italic/BoldItalic + NotoSansMono-Regular/Bold)
   inside, e.g. from the notofonts releases:
   https://github.com/notofonts/notofonts.github.io/tree/main/fonts/NotoSans/hinted/ttf
   https://github.com/notofonts/notofonts.github.io/tree/main/fonts/NotoSansMono/hinted/ttf
3. Compile:

       tectonic -X compile demultiplexing_encrypted_camera_telemetry.tex

The shipped PDF already has all fonts embedded, so reading it requires nothing.
