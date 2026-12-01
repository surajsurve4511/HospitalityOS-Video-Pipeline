# HospitalityOS-Video-Pipeline — Free Open-Source Programmatic Video Editing via Kdenlive MCP

[![License: AGPL v3](https://img.shields.io/badge/License-AGPLv3-blue.svg)](https://www.gnu.org/licenses/agpl-3.0)
[![Runtime: Node.js ESM](https://img.shields.io/badge/Node.js-ESM-green.svg)](https://nodejs.org/)
[![Protocol: MCP](https://img.shields.io/badge/Protocol-Kdenlive%20MCP-purple.svg)](https://modelcontextprotocol.io/)

![HospitalityOS-Video-Pipeline Architecture](docs/architecture.png)

**HospitalityOS-Video-Pipeline** is a **free, open-source programmatic video production pipeline** built on **Node.js** and the **Model Context Protocol (`kdenlive-mcp`)**. It automates end-to-end marketing video assembly—project creation, external media ingestion, timeline sequencing, BT.709 color configuration, `.srt`/`.vtt` subtitle alignment, and YouTube 1080p (`libx264`/`aac`) rendering—entirely in code.

---

## Problem Statement & Societal Impact

- **The Problem:** Manual non-linear video editing (NLE) is slow, repetitive, and non-reproducible, while cloud AI video SaaS platforms charge steep monthly subscriptions and watermark exports.
- **The Solution:** Treat video editing as **version-controlled code** using open-source **Kdenlive** + **MCP (`StdioClientTransport`)** with optimistic revision locking and async render job polling (`waitForJob`).

---

## Feature Map

| Component | Purpose | File |
| :--- | :--- | :--- |
| **MCP Video Orchestrator** | Connects to `kdenlive-mcp` via stdio, creates 1080p@24fps BT.709 project, imports clips & audio, sequences timeline, renders | [`build_marketing_video.mjs`](build_marketing_video.mjs) |
| **Subtitles** | Time-synced `.srt` and `.vtt` marketing captions | [`HospitalityOS_Marketing.srt`](HospitalityOS_Marketing.srt), [`HospitalityOS_Marketing.vtt`](HospitalityOS_Marketing.vtt) |
| **Scene Thumbnails** | Visual storyboard frames (`clip_00` – `clip_08`) | [`thumbnails/`](thumbnails/) |

---

## Quickstart

```bash
git clone https://github.com/surajsurve4511/HospitalityOS-Video-Pipeline.git
cd HospitalityOS-Video-Pipeline
# Configure your Kdenlive MCP server path & media clips in build_marketing_video.mjs, then:
node build_marketing_video.mjs
```

---

## Pending Work & Roadmap (Call for Contributors)
- [ ] **CLI & Config-Driven Storyboards:** Load clip order, transitions, and text overlays from a JSON/YAML manifest via CLI flags.
- [ ] **Environment Variable Paths:** Replace local workspace paths with `process.env.WORKSPACE` and `process.env.KDENLIVE_MCP_CLI`.

See [CONTRIBUTING.md](CONTRIBUTING.md) | **License:** `AGPL-3.0-or-later` ([LICENSE](LICENSE)) | **Cite:** [CITATION.cff](CITATION.cff) | **Commercial Licensing:** Contact **Suraj Prakash Surve** (`@surajsurve4511` / [surajsurve4511.github.io](https://surajsurve4511.github.io)).

**Tags:** `#kdenlive` `#mcp` `#model-context-protocol` `#video-automation` `#programmatic-video` `#nodejs` `#open-source`
