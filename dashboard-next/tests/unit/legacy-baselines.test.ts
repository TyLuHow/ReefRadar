// @vitest-environment node
/**
 * Phase 4 guard (UI-SPEC "Legacy isolation" item 1): the 33 Linux visual baselines in
 * tests/e2e/visual.spec.ts-snapshots are the truth for the legacy routes and must not change
 * while the design system lands. This test pins the exact set of file names and the sha256 of
 * every file.
 *
 * Re-recorded in the level-up of December 2026 (docs/level-up.md), at the owner's request, after each image was looked at.
 * Change the record below only together with an owner-accepted visual review. Never
 * regenerate the baselines as a side effect of a styling change.
 */
import { describe, expect, it } from 'vitest';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const LEGACY_BASELINE_SHA256: Record<string, string> = {
  'about-1024-visual-linux.png':
    '03a0bc8cd6ddafbf1e7774270160c206ee970983a0a9c3d5eeb977cefcfa93a8',
  'about-1440-visual-linux.png':
    '293829d7dede53b40587c8b2255dfee4840e2ddf9aadf27f88432ae36c1186f4',
  'about-390-visual-linux.png':
    '9916198ebd1a0aba3430909ba05b571886ed529123ec29a052005a0789e79618',
  'analyze-1024-visual-linux.png':
    '02c5e53844ed562f71ea185f547d3e87e11c343e5d51752234f34504641c49c3',
  'analyze-1440-visual-linux.png':
    '7c5a19608905c8cf423e8ebc815eed41d9d528689cc440a471bff7eb7d6894b5',
  'analyze-390-visual-linux.png':
    'b1001c368f9e20abff15426893d7698c0bf05a59b75d9255c996ed2ffa485c75',
  'compare-1024-visual-linux.png':
    'f9bc96b8ec9e9ef0d28c620575635f5762b06a3d861ac0ae7409103a4c9646b4',
  'compare-1440-visual-linux.png':
    '1c93628621a929edb4d4cdaa569af3bb7c38555b505b816f1854d1829e6d70dd',
  'compare-390-visual-linux.png':
    '3d339d874ccedbdf1759a491a96acf64a259c8af84d7c47faeaff35a88705077',
  'dashboard-1024-visual-linux.png':
    '4147df1b0f7a4d0d641795d7dd5050784e07fceaeb461c798c8901f949e94b5a',
  'dashboard-1440-visual-linux.png':
    '9d3f53d686252294b8e4ac9bb3ed744168a4a782bfc595c7d0899d50537be08d',
  'dashboard-390-visual-linux.png':
    'ddeb1a3d8fbd80661ccebc788a4ce76e9a40e60234a761bcfaa579778ab907de',
  'experience-1024-visual-linux.png':
    '9a5d806eb1636894d2444f497deb872938bbf016edca0c780786200552b4fc7f',
  'experience-1440-visual-linux.png':
    '9a5d806eb1636894d2444f497deb872938bbf016edca0c780786200552b4fc7f',
  'experience-390-visual-linux.png':
    'b53cd775f4a12957c6d3339b1fb0881fc5bf9adfd8a47a0647d6736a3c09fabe',
  'experience-compare-1024-visual-linux.png':
    '7e9fc838c61c31a0782b11635ca2547d77d1d4c55695e275f3d613f40aee20dc',
  'experience-compare-1440-visual-linux.png':
    'f2383a5d1a0858f1419d4e01da62e07e1c95fb68a81fbee0f68df6c843b33956',
  'experience-compare-390-visual-linux.png':
    '7c634e2a36f6ca3a2abc5b8d77650d380da01a2af04e353a547fa339e8a6b8b7',
  'experience-demo-1024-visual-linux.png':
    '41d79c3cc64abcbba9342e799e3bb4fd078d706396ae944a202d072e76a476a5',
  'experience-demo-1440-visual-linux.png':
    '80f2a82908794ac4876cbeb9c464f33a2d0e41b1cc485e553c00e8dd14ef1eb8',
  'experience-demo-390-visual-linux.png':
    '9bfe95889e70302632424c6c3af756b3130eb8a9156c64ec41bf08034b635349',
  'experience-sample-1024-visual-linux.png':
    '14a4047508e1c0435cdfb082704925ce3169430af06149cdca47b95d069c6cec',
  'experience-sample-1440-visual-linux.png':
    '88d6f6c8e291b2547e177a9766b24f709de40844dd8999a4e6aaea5484204475',
  'experience-sample-390-visual-linux.png':
    '7433c501fecd1996d9cae453b65f71daa4160c4ddcbee8bdd9eebced75023c7c',
  'landing-1024-visual-linux.png':
    '62c1400f259621035adf720599e9e7dd946e82cac42ec0d841e2819124853076',
  'landing-1440-visual-linux.png':
    'f4504c281aea58e5f12aea30f450488f0f13dcaae0e84851d31b29634891ac62',
  'landing-390-visual-linux.png':
    '07ba6716fc57da4e90449682731967d7b4be3375d967601158ad7d1ebc42b0c6',
  'map-1024-visual-linux.png':
    '215ed7cf95da38937d01baa7be53b61d6e2579215feefa24db55b7aa5e39e8ac',
  'map-1440-visual-linux.png':
    '580142876e86b7baab6f8a4e3179de58b13245288ed77c61919acbf93719a46b',
  'map-390-visual-linux.png':
    'aa3d2e378e16190c20a9d43d756bd158f046ceb9fcad4d5af01118d9beff4944',
  'sites-1024-visual-linux.png':
    '006151c5ca92decbb1a396a620f49b0a0e86ac08e35231fda7a9784c56775d7f',
  'sites-1440-visual-linux.png':
    '6d11fb8489cbf34838bfbf33f07b9794c8dda7da943e74ade12237b0e37b189f',
  'sites-390-visual-linux.png':
    '9ca41319d0bbf399926d903bd1616d5c363faa01b193e5654ce9ef9bbb3ac526',
};

const SNAPSHOT_DIR = path.resolve(__dirname, '../e2e/visual.spec.ts-snapshots');

describe('legacy visual baselines', () => {
  it('holds exactly the 33 recorded files (none added, none removed)', () => {
    const recorded = Object.keys(LEGACY_BASELINE_SHA256).sort();
    expect(recorded).toHaveLength(33);
    expect(fs.readdirSync(SNAPSHOT_DIR).sort()).toEqual(recorded);
  });

  it('keeps every baseline byte-identical to the pre-phase file', () => {
    const changed = Object.entries(LEGACY_BASELINE_SHA256)
      .filter(([name, sha]) => {
        const bytes = fs.readFileSync(path.join(SNAPSHOT_DIR, name));
        return crypto.createHash('sha256').update(bytes).digest('hex') !== sha;
      })
      .map(([name]) => name);
    expect(changed, 'baselines whose bytes changed').toEqual([]);
  });
});
