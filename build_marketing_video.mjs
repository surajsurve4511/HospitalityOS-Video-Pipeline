import { Client } from '/home/suraj/kdenlive-mcp/node_modules/@modelcontextprotocol/sdk/dist/esm/client/index.js';
import { StdioClientTransport } from '/home/suraj/kdenlive-mcp/node_modules/@modelcontextprotocol/sdk/dist/esm/client/stdio.js';
import { mkdir, rm, writeFile, copyFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const WORKSPACE = '/home/suraj/Suraj/MY_OS/video generation';
const CLIPS_DIR = join(WORKSPACE, 'Hospitality OS/01');
const PROJECT_DIR = join(WORKSPACE, 'HospitalityOS_Project');
const SERVER_CLI = '/home/suraj/kdenlive-mcp/apps/mcp-server/dist/cli.js';

function envelope(result) {
  const value = result.structuredContent;
  if (value?.ok !== true || value.data === undefined) {
    throw new Error(`MCP error: ${JSON.stringify(value?.error || result)}`);
  }
  return value.data;
}

async function call(client, name, args) {
  const res = await client.callTool({ name, arguments: args });
  return envelope(res);
}

async function waitForJob(client, jobId, maxSeconds = 240) {
  const deadline = Date.now() + maxSeconds * 1000;
  while (Date.now() < deadline) {
    const job = await call(client, 'job_get', { jobId });
    if (job.status === 'succeeded') return job;
    if (job.status === 'failed' || job.status === 'cancelled') {
      throw new Error(`Job ${jobId} ${job.status}: ${job.error}`);
    }
    await new Promise(r => setTimeout(r, 600));
  }
  throw new Error(`Timed out waiting for job ${jobId}`);
}

async function main() {
  console.log('--- Initializing Kdenlive MCP Client ---');
  if (existsSync(PROJECT_DIR)) {
    await rm(PROJECT_DIR, { recursive: true, force: true });
  }
  await mkdir(PROJECT_DIR, { recursive: true });

  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [
      SERVER_CLI,
      '--root', WORKSPACE,
      '--state', join(WORKSPACE, '.kdenlive-state'),
      '--client-id', 'hospitality-os-marketing'
    ],
    cwd: WORKSPACE,
    stderr: 'pipe'
  });

  const client = new Client({
    name: 'hospitality-os-marketing',
    version: '1.0.0'
  });

  await client.connect(transport);
  console.log('Connected to Kdenlive MCP Server.');

  try {
    // 1. Create Project
    console.log('Creating canonical project...');
    const project = await call(client, 'project_create', {
      path: PROJECT_DIR,
      name: 'HospitalityOS Marketing Campaign',
      settings: {
        fps: { numerator: 24, denominator: 1 },
        width: 1920,
        height: 1080,
        audioSampleRate: 48000,
        color: {
          primaries: 'bt709',
          transfer: 'bt709',
          matrix: 'bt709',
          range: 'limited'
        },
        exportDefaults: {
          profile: 'youtube-1080p',
          videoCodec: 'libx264',
          audioCodec: 'aac'
        }
      }
    });

    let currentRevision = project.revision;
    const projectId = project.id;
    console.log(`Project created. ID: ${projectId}, Rev: ${currentRevision}`);

    // 2. Import Media
    const mediaFiles = [
      join(CLIPS_DIR, 'Entrepreneur_launches_unified_ho…_e1451d1d.mp4'),
      join(CLIPS_DIR, 'Light_trails_converging_for_bran…_0e2dda70.mp4'),
      join(CLIPS_DIR, 'Digital_platforms_form_unified_e…_c0a4a2de.mp4'),
      join(CLIPS_DIR, 'Administrator_managing_mess_oper…_7e3411b4.mp4'),
      join(CLIPS_DIR, 'Man_observing_connected_technolo…_e3f2d24c.mp4'),
      join(CLIPS_DIR, 'Entrepreneur_managing_hospitalit…_a52c911a.mp4'),
      join(CLIPS_DIR, 'DINEMASTER_restaurant_management…_49e2b9f4.mp4'),
      join(CLIPS_DIR, 'Receptionist_welcomes_guests_and…_55537ebc.mp4'),
      join(WORKSPACE, 'Hospitality OS/scene_09_outro.mp4'),
      join(WORKSPACE, 'audio/soundtrack_master.wav')
    ];

    console.log('Importing media files in external mode...');
    const importRes = await call(client, 'media_import', {
      projectId,
      expectedRevision: currentRevision,
      paths: mediaFiles,
      mode: 'external'
    });
    currentRevision = importRes.revision;
    console.log(`Imported ${importRes.imported.length} assets. Rev: ${currentRevision}`);

    const assetMap = new Map();
    for (const a of importRes.imported) {
      assetMap.set(a.location.path, a.id);
    }

    // 3. Query existing tracks
    const projState = await call(client, 'project_get', { projectId });
    console.log(`Current tracks: ${projState.tracks.map(t => `${t.name} (${t.kind})`).join(', ')}`);

    let videoTrack = projState.tracks.find(t => t.kind === 'video');
    let audioTrack = projState.tracks.find(t => t.kind === 'audio');

    if (!videoTrack) {
      console.log('Adding video track V1...');
      const vTrackRes = await call(client, 'timeline_add_track', {
        projectId,
        expectedRevision: currentRevision,
        kind: 'video',
        name: 'V1 (Video)'
      });
      currentRevision = vTrackRes.revision;
      videoTrack = { id: vTrackRes.trackId };
    }

    if (!audioTrack) {
      console.log('Adding audio track A1...');
      const trackRes = await call(client, 'timeline_add_track', {
        projectId,
        expectedRevision: currentRevision,
        kind: 'audio',
        name: 'A1 (Soundtrack)'
      });
      currentRevision = trackRes.revision;
      audioTrack = { id: trackRes.trackId };
    }

    // 4. Place Video Clips on Video Track
    const scenes = [
      { path: mediaFiles[0], in: 0, out: 204 },
      { path: mediaFiles[1], in: 0, out: 204 },
      { path: mediaFiles[2], in: 0, out: 156 },
      { path: mediaFiles[3], in: 0, out: 204 },
      { path: mediaFiles[4], in: 0, out: 156 },
      { path: mediaFiles[5], in: 0, out: 168 },
      { path: mediaFiles[6], in: 0, out: 168 },
      { path: mediaFiles[7], in: 0, out: 156 },
      { path: mediaFiles[8], in: 0, out: 196 }
    ];

    const videoRequests = scenes.map(s => ({
      assetId: assetMap.get(s.path),
      sourceIn: s.in,
      sourceOut: s.out,
      linkedAv: false
    }));

    console.log('Adding video clips to timeline...');
    const addClipsRes = await call(client, 'timeline_add_clips', {
      projectId,
      expectedRevision: currentRevision,
      requests: videoRequests,
      options: {
        mode: 'append',
        trackId: videoTrack.id
      }
    });
    currentRevision = addClipsRes.revision;
    console.log(`Placed ${videoRequests.length} video clips. Rev: ${currentRevision}`);

    // 5. Add Master Audio to Audio Track
    const audioAssetId = assetMap.get(mediaFiles[9]);
    console.log('Adding soundtrack to audio track...');
    const addAudioRes = await call(client, 'timeline_add_clips', {
      projectId,
      expectedRevision: currentRevision,
      requests: [{
        assetId: audioAssetId,
        sourceIn: 0,
        sourceOut: 1612,
        linkedAv: false
      }],
      options: {
        mode: 'overwrite',
        trackId: audioTrack.id,
        timelineStart: 0
      }
    });
    currentRevision = addAudioRes.revision;
    console.log(`Soundtrack placed. Rev: ${currentRevision}`);

    // 6. Add Captions
    const captionItems = [
      {
        start: 6,
        end: 198,
        text: 'HOSPITALITY OS : Next-Gen Operational Intelligence',
        style: { preset: 'default', position: 'bottom' }
      },
      {
        start: 210,
        end: 402,
        text: 'ONE UNIFIED PLATFORM : MessMaster • DineMaster • StayServe',
        style: { preset: 'default', position: 'bottom' }
      },
      {
        start: 414,
        end: 558,
        text: 'REAL-TIME CLOUD SYNC : Zero Friction Across Multi-Unit Operations',
        style: { preset: 'default', position: 'bottom' }
      },
      {
        start: 570,
        end: 762,
        text: 'MESSMASTER : Accurate Daily Meal Sessions & Automated Student Dues',
        style: { preset: 'default', position: 'bottom' }
      },
      {
        start: 774,
        end: 918,
        text: 'SMART CAFETERIA REDEMPTION : Instant Barcode/QR Verification & Zero Waste',
        style: { preset: 'default', position: 'bottom' }
      },
      {
        start: 930,
        end: 1086,
        text: 'BUILT FOR SCALE : Trusted by Operators & Residents Across Hostels & PGs',
        style: { preset: 'default', position: 'bottom' }
      },
      {
        start: 1098,
        end: 1254,
        text: 'DINEMASTER RESTAURANT POS : Accelerated Kitchen Tickets & Table Turns',
        style: { preset: 'default', position: 'bottom' }
      },
      {
        start: 1266,
        end: 1410,
        text: 'STAYSERVE HOTEL FRONT DESK : Seamless Guest Check-In & Folio Billing',
        style: { preset: 'default', position: 'bottom' }
      },
      {
        start: 1422,
        end: 1606,
        text: 'HOSPITALITY OS : Book Early Access & Pilot Demo at survecompany@gmail.com',
        style: { preset: 'default', position: 'bottom' }
      }
    ];

    console.log('Adding synchronized captions...');
    const captionsRes = await call(client, 'caption_edit', {
      projectId,
      expectedRevision: currentRevision,
      action: 'add',
      items: captionItems
    });
    currentRevision = captionsRes.revision;
    console.log(`Captions added. Rev: ${currentRevision}`);

    // Export Captions (SRT & WebVTT)
    console.log('Exporting SRT captions...');
    const srtRes = await call(client, 'caption_export', {
      projectId,
      format: 'srt',
      outputName: 'HospitalityOS_Marketing'
    });
    console.log(`Captions SRT exported: ${srtRes.path}`);

    const vttRes = await call(client, 'caption_export', {
      projectId,
      format: 'vtt',
      outputName: 'HospitalityOS_Marketing'
    });
    console.log(`Captions WebVTT exported: ${vttRes.path}`);

    // Copy caption files to workspace root
    if (srtRes.path && existsSync(srtRes.path)) {
      await copyFile(srtRes.path, join(WORKSPACE, 'HospitalityOS_Marketing.srt'));
    }
    if (vttRes.path && existsSync(vttRes.path)) {
      await copyFile(vttRes.path, join(WORKSPACE, 'HospitalityOS_Marketing.vtt'));
    }

    // 7. Export Editable .kdenlive Project Interchange
    console.log('Exporting Kdenlive interchange project (.kdenlive)...');
    const interchangeRes = await call(client, 'interchange_export', {
      projectId,
      format: 'kdenlive',
      outputName: 'HospitalityOS_Marketing'
    });
    console.log(`Interchange exported. Artifact ID: ${interchangeRes.artifactId}`);

    const resource = await client.readResource({
      uri: `kdenlive://interchange/artifacts/${interchangeRes.artifactId}`
    });
    const kdenliveXml = resource.contents[0]?.text;
    if (kdenliveXml) {
      const destProjectFile = join(WORKSPACE, 'HospitalityOS_Marketing.kdenlive');
      await writeFile(destProjectFile, kdenliveXml, 'utf8');
      console.log(`Saved editable Kdenlive project: ${destProjectFile}`);
    }

    // 8. Submit Final 1080p Render
    console.log('Submitting 1080p video render job (youtube-1080p profile)...');
    const renderRes = await call(client, 'render_submit', {
      projectId,
      profileId: 'youtube-1080p',
      outputName: 'HospitalityOS_Marketing_1080p'
    });
    console.log(`Render job submitted: ${renderRes.id}. Waiting for render completion...`);

    const completedJob = await waitForJob(client, renderRes.id, 300);
    console.log(`Render job finished with status: ${completedJob.status}`);
    console.log(`Rendered output path: ${completedJob.outputPath}`);

    // 9. Run Verification
    console.log('Verifying rendered output quality & sync...');
    const verifyRes = await call(client, 'job_verify', {
      jobId: renderRes.id
    });
    console.log('Verification result:', JSON.stringify(verifyRes, null, 2));

    // Copy rendered output to root of workspace
    if (completedJob.outputPath && existsSync(completedJob.outputPath)) {
      const finalMp4 = join(WORKSPACE, 'HospitalityOS_Marketing_1080p.mp4');
      await copyFile(completedJob.outputPath, finalMp4);
      console.log(`Copied final delivery video to: ${finalMp4}`);
    }

    console.log('--- ALL WORKFLOW STEPS COMPLETED SUCCESSFULLY ---');
  } finally {
    await client.close();
  }
}

main().catch(err => {
  console.error('Build failed:', err);
  process.exit(1);
});
