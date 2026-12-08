import CrusherStudio, { type Brand } from '../components/CrusherStudio';
import { Faq } from '../components/ui';
import { MACHINES } from '../engine/machines';

function Hero({ kicker, title, sub, accent, stats }: { kicker: string; title: string; sub: string; accent: string; stats: [string, string][] }) {
  return (
    <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
      <div className="max-w-2xl">
        <div className="mb-2 text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: accent }}>
          {kicker}
        </div>
        <h1 className="text-3xl font-black leading-tight text-white md:text-4xl">{title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">{sub}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {stats.map(([v, l]) => (
          <div key={l} className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2 text-center">
            <div className="text-lg font-black text-white">{v}</div>
            <div className="text-[10px] uppercase tracking-wider text-zinc-500">{l}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Grid({ items, accent }: { items: [string, string][]; accent: string }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map(([t, d]) => (
        <div key={t} className="rounded-xl border border-white/5 bg-white/[0.02] p-4">
          <div className="mb-1 text-sm font-bold" style={{ color: accent }}>
            {t}
          </div>
          <p className="text-sm leading-relaxed text-zinc-400">{d}</p>
        </div>
      ))}
    </div>
  );
}

function H2({ children }: { children: string }) {
  return <h2 className="mb-3 mt-10 text-xl font-black text-white">{children}</h2>;
}

// ---------------- NexusBoxLab ----------------
const NEXUS: Brand = {
  key: 'nexusboxlab',
  accent: '#a3e635',
  machines: ['press', 'gear', 'hook', 'revolver', 'scissors', 'guillotine', 'stamp', 'vtwin', 'triphammer', 'metronome', 'swing', 'jaw', 'twin', 'quad'],
  defaults: { machine: 'press', backdrop: 'Factory', ramStyle: 'Steel', ballStyle: 'Glossy', effect: 'Confetti', title: 'Will it reach {target}?', watermark: 'NexusBoxLab' },
  allowImages: true,
};

export function NexusModule() {
  const A = NEXUS.accent;
  return (
    <div>
      <Hero
        kicker="NexusBoxLab · Lab"
        title="Make satisfying physics videos"
        sub="Pick a machine. Tweak it live. Render it for TikTok, Reels and Shorts. Every ball it crushes splits into new copies, so the arena keeps filling up — until it bursts."
        accent={A}
        stats={[['2,233', 'Creators'], ['12,087', 'Features used'], ['1,080', 'Minutes of video']]}
      />
      <CrusherStudio brand={NEXUS} />
      <H2>What you can make</H2>
      <Grid
        accent={A}
        items={[
          ['14 machines', 'Presses, hooks, a revolver and more. Each one crushes in its own way.'],
          ['19 arena shapes', 'From a classic ring to stars, hearts, crosses and more. Shaped arenas turn slowly like a drum.'],
          ['18 ram styles', 'Neon, wood, crystal, granite, carbon and more, in any colour.'],
          ['12 ball styles', 'Glossy, glass, marble, neon, pixel and more, with colour themes.'],
          ['13 crush effects', 'Confetti, sparks, shockwaves, bubbles and more on every crush.'],
          ['14 pop sounds', 'Pops, corks, an egg crack, glass and more, plus machine sounds.'],
        ]}
      />
      <H2>Make it personal</H2>
      <Grid
        accent={A}
        items={[
          ['Crush your friends', 'Their face on every ball. Upload a picture in the Balls tab and watch them pop.'],
          ['Promote your brand', 'Your product on the balls, your logo behind (Look → Backdrop). Ads people watch.'],
          ['Render in one click', 'Render a vertical 1080 × 1920 video right on your device, with sound.'],
        ]}
      />
      <H2>How it works</H2>
      <Grid
        accent={A}
        items={[
          ['1 · Pick a machine', 'Choose one of 14 crushing machines and drop it into an arena.'],
          ['2 · Make it yours', 'Change the balls, the rams, the arena, the backdrop, the colours, the sounds and the title. The simulation reacts live.'],
          ['3 · Render and post', 'Render a vertical 1080p video, then post it to TikTok, Instagram Reels or YouTube Shorts.'],
        ]}
      />
      <H2>Questions</H2>
      <div className="space-y-2">
        <Faq q="Is NexusBoxLab a game?" a="No. It is a tool to make the satisfying physics videos you see on TikTok, Instagram and YouTube: pick a machine, tweak it and watch it live in your browser, then render it as a video." />
        <Faq q="Can I use my own photos or logo?" a="Yes. Put any picture on every ball, or behind the machine as the backdrop. A PNG with a see-through background bounces around on its own." />
        <Faq q="What quality are the videos?" a="Every video is 1080 × 1920 (vertical 9:16) with sound, recorded directly from the simulation canvas." />
        <Faq q="Why does the preview sometimes slow down?" a="The preview simulates thousands of balls live on your device. The physics runs at a fixed time step, so a slow frame never changes the outcome of a run." />
      </div>
    </div>
  );
}

// ---------------- Splitworks ----------------
const SPLIT: Brand = {
  key: 'splitworks',
  accent: '#f97316',
  machines: ['press', 'gear', 'vtwin', 'stamp', 'scissors', 'triphammer', 'metronome', 'guillotine'],
  defaults: { machine: 'press', backdrop: 'Studio', ramStyle: 'Hazard', ballStyle: 'Glossy', palette: 'Candy', effect: 'Shockwave', sound: 'Pop', title: 'Will it reach {target}?', watermark: '@yourchannel' },
  ballStyles: ['Glossy', 'Flat', 'Glass', 'Neon'],
  palettes: ['Candy', 'Neon', 'Pastel', 'Ocean', 'Sunset', 'Mono'],
  backdrops: ['Studio', 'Factory', 'Night', 'Grid', 'Black'],
  arenas: ['Ring'],
};

export function SplitworksModule() {
  const A = SPLIT.accent;
  return (
    <div>
      <Hero
        kicker="Splitworks · 1 Ball vs a Machine"
        title="Make the videos behind 90.9M views"
        sub="Pick one of our machines, change the balls, the gravity and the speed, and watch every ball it crushes split in two until the ring gives way. Then save it as a full-size video for TikTok, Reels and Shorts."
        accent={A}
        stats={[['90.9M', 'Views'], ['77.5%', 'Watched to end'], ['168', 'Videos posted']]}
      />
      <CrusherStudio brand={SPLIT} />
      <H2>The eight machines</H2>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {SPLIT.machines.map((m, i) => (
          <div key={m} className="rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2 font-mono text-sm text-zinc-300">
            <span style={{ color: A }}>{i + 1}</span> {MACHINES[m].toLowerCase()}
          </div>
        ))}
      </div>
      <H2>Every pick is a new video</H2>
      <Grid
        accent={A}
        items={[
          ['First crush fast', 'The first ball starts where the machine catches it — the first crush comes within the first second or two.'],
          ['The question has a number', '"Will it reach 1,500?" — the number is chosen slightly above what the ring can hold, so the answer is "almost".'],
          ['The ring gives way', 'When a new copy no longer fits anywhere, the ring shatters: "gave way at 20.2 s with 1,461 balls, 39 short of 1,500".'],
          ['Seeds', 'A run from another starting number is another video: the balls take other paths and the ring gives way at another count.'],
          ['Sounds with a cause', 'Every pop has a crush you can see; every clank has a ram that hits. Gaps stay silent.'],
          ['Your name on it', 'The watermark is your channel name. Set it in the Text tab.'],
        ]}
      />
      <H2>Five of the fifty-two rules</H2>
      <div className="space-y-2">
        {[
          'Judge a format on its median over a full week, never on its best video.',
          'Ask a question with a number in it on the first frame, and choose the number so the answer is “almost”.',
          'Every sound needs a cause the viewer can see. Leave the gaps silent.',
          'Posting more buys more chances at a hit. It does not buy better posts.',
          'Plan on no platform income in the first month. Count followers and subscribers.',
        ].map((r, i) => (
          <div key={i} className="flex gap-3 rounded-lg border border-white/5 bg-white/[0.02] px-4 py-3 text-sm text-zinc-300">
            <span className="font-mono font-bold" style={{ color: A }}>
              {['01', '10', '16', '29', '33'][i]}
            </span>
            {r}
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------- BimBall ----------------
const BIM: Brand = {
  key: 'bimball',
  accent: '#38bdf8',
  machines: ['hook', 'gear', 'takeover', 'swing', 'press', 'jaw', 'revolver', 'scissors', 'quad', 'twin'],
  defaults: { machine: 'hook', backdrop: 'Night', ramStyle: 'Neon', ramColor: '#38bdf8', ballStyle: 'Glossy', palette: 'Rainbow', effect: 'Sparks', sound: 'Marimba', title: 'Will it reach {target}?', watermark: 'BimBall Studio' },
  ballStyles: ['Glossy', 'Flat', 'Emoji', 'Face', 'Neon', 'Glass'],
  seedTools: true,
};

export function BimBallModule() {
  const A = BIM.accent;
  return (
    <div>
      <Hero
        kicker="BimBall Studio"
        title="Create trending satisfying videos in minutes"
        sub="Pick a ball machine, change colours, sounds and text while it plays, and export a ready-to-post 1080 × 1920 video. Hook Crush, Gear Crusher, Color Takeover and more."
        accent={A}
        stats={[['10', 'Machines'], ['9M+', 'Views on one video'], ['∞', 'Unique runs']]}
      />
      <CrusherStudio brand={BIM} />
      <H2>Everything a satisfying video needs</H2>
      <Grid
        accent={A}
        items={[
          ['🎲 Every run is unique', 'Each restart uses a new random seed. Lock a seed to replay a run you liked, or press the dice for a random machine with a random look.'],
          ['⚡ Live settings', 'Move a slider and the machine changes at once.'],
          ['🎵 Sound in the video', 'Pops, crushes, notes and a big finish, recorded into the file.'],
          ['🎨 Themes and styles', 'Colour themes, glossy, flat and emoji balls, arena shapes and backdrops.'],
          ['💬 Titles and counters', 'A hook like “Will it reach 1024?” and live counters keep people watching.'],
          ['🟥🟦 Color Takeover', 'Two coloured presses fight: every ball a press crushes is reborn in its colour. Who takes over the ring?'],
        ]}
      />
      <H2>Questions</H2>
      <div className="space-y-2">
        <Faq q="How do I make the exact same run again?" a="Every run has a seed shown at the top. Click the lock next to it, and Restart replays that run exactly. Type in a seed to replay any run." />
        <Faq q="The export button — what do I do?" a="Press Render video: the run restarts, records by itself and downloads the video when the ring bursts." />
        <Faq q="Does it work on my phone?" a="The preview works on phones. For exporting we recommend a computer with an up-to-date Chrome or Edge." />
      </div>
    </div>
  );
}
