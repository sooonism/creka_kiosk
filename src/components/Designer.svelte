<script lang="ts">
  import { onMount } from "svelte";
  import { DEFAULT_CAPTIONS, DEFAULT_DESIGN, DEFAULT_PLACE, SHIPPED_ALERT, SHIPPED_IDLE, type Design, type Place, type PlaceKey } from "../lib/design";

  let me = $state<string | null>(null);
  let checked = $state(false);
  let email = $state("");
  let otp = $state("");
  let sent = $state(false);
  let msg = $state("");
  let design = $state<Design>(DEFAULT_DESIGN);

  // editable copies of the alert text and the positions, saved with their own buttons
  let message = $state("");
  let captions = $state(""); // one per line
  let place = $state<Record<PlaceKey, Place>>(structuredClone(DEFAULT_PLACE));
  let placeKey = $state<PlaceKey>("left");
  const PLACES: [PlaceKey, string][] = [["left", "1 user on the left"], ["right", "1 user on the right"], ["multi", "more than 1 user"]];
  const SLIDERS: [keyof Place, number, number, number][] = [["x", -300, 300, 1], ["y", -300, 300, 1], ["r", -180, 180, 1], ["s", 0.5, 10, 0.1]];
  const adopt = (d: Design) => {
    design = d;
    message = d.alert.message;
    captions = (d.captions?.length ? d.captions : DEFAULT_CAPTIONS).join("\n"); // the shipped ones as the example
    place = structuredClone(d.place ?? DEFAULT_PLACE);
  };
  // vite's dev server serves a freshly written upload only after its file watcher notices it, so the first request can 404: retry a few times
  const retry = (e: Event) => {
    const img = e.currentTarget as HTMLImageElement;
    const n = Number(img.dataset.retry ?? 0);
    if (n >= 4) return;
    img.dataset.retry = String(n + 1);
    setTimeout(() => (img.src = `${img.src.split("?")[0]}?r=${Date.now()}`), 800);
  };
  const loadDesign = async () => adopt(await fetch("/api/design").then((r) => r.json()));
  onMount(async () => {
    const r = await fetch("/api/designer-auth");
    me = r.ok ? (await r.json()).email : null;
    checked = true;
    if (me) loadDesign();
  });

  async function auth(body: object) {
    const r = await fetch("/api/designer-auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    msg = r.ok ? "" : `error: ${(await r.json()).error}`;
    return r.ok;
  }
  const sendCode = async () => (sent = await auth({ email }));
  const verify = async () => {
    if (!(await auth({ email, otp }))) return;
    me = email; otp = ""; sent = false;
    loadDesign();
  };
  const logout = async () => { await fetch("/api/designer-auth", { method: "DELETE" }); me = null; };

  async function send(res: Response) {
    const j = await res.json();
    if (res.ok) adopt(j), (msg = "saved, kiosks pick it up on their next page reload");
    else msg = `error: ${j.error}`;
  }
  async function upload(kind: "bg" | "pose" | "idle" | "alert", e: Event & { currentTarget: HTMLInputElement }) {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = ""; // so the same file can be picked again
    if (!file) return;
    msg = "uploading…";
    const body = new FormData();
    body.append("kind", kind);
    body.append("file", file);
    await send(await fetch("/api/design", { method: "POST", body }));
  }
  const remove = async (kind: "bg" | "pose" | "idle" | "alert" | "place", url = "") =>
    send(await fetch(`/api/design?kind=${kind}&url=${encodeURIComponent(url)}`, { method: "DELETE" }));
  const save = async (body: object) =>
    send(await fetch("/api/design", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));
</script>

<h1>Nkob designer</h1>
{#if !checked}
  <p class="hint">…</p>
{:else if !me}
  <form class="card login" onsubmit={(e) => (e.preventDefault(), sent ? verify() : sendCode())}>
    <h3>Designer login</h3>
    <input type="email" name="email" autocomplete="email" placeholder="your email" bind:value={email} required />
    {#if sent}<input name="otp" inputmode="numeric" autocomplete="one-time-code" placeholder="code from email" bind:value={otp} required />{/if}
    <button>{sent ? "Verify" : "Send code"}</button>
    <span class="msg">{msg}</span>
  </form>
{:else}
  <p class="hint">{me} · <button class="link" onclick={logout}>sign out</button> <span class="msg">{msg}</span></p>

  <section class="card">
    <h3>Background</h3>
    <img class="bg" src={design.bg} alt="Current background" onerror={retry} />
    <label class="up">Upload new background <small>PNG, WebP or JPEG · max 8 MB</small><input type="file" accept="image/png,image/webp,image/jpeg" onchange={(e) => upload("bg", e)} /></label>
    {#if design.bg !== DEFAULT_DESIGN.bg}<button onclick={() => remove("bg")}>Reset to original</button>{/if}
    <p class="hint">Fills the whole screen (cropped to cover). Use the kiosk's orientation.</p>
  </section>

  <section class="card">
    <h3>Nkob expressions <small>({design.poses.length}, the live cam cycles through them)</small></h3>
    <div class="poses">
      {#each design.poses as url}
        <figure>
          <img src={url} alt="Nkob expression" onerror={retry} />
          <button class="del" onclick={() => remove("pose", url)} disabled={design.poses.length <= 2}>Delete</button>
        </figure>
      {/each}
    </div>
    <label class="up">Add expression <small>PNG or WebP, transparent · max 8 MB</small><input type="file" accept="image/png,image/webp" onchange={(e) => upload("pose", e)} /></label>
    <p class="hint">Same framing as the existing ones. At least 2 are kept.</p>
  </section>

  <section class="card">
    <h3>Idle <small>({design.idle.length || "shipped"}, one shows at a time while nobody is in front of the kiosk)</small></h3>
    <div class="poses">
      {#each design.idle.length ? design.idle : [SHIPPED_IDLE] as url}
        <figure>
          <img src={url} alt="Idle pose" onerror={retry} />
          {#if design.idle.length}<button class="del" onclick={() => remove("idle", url)}>Delete</button>{/if}
        </figure>
      {/each}
    </div>
    <label class="up">Add idle pose <small>PNG or WebP, transparent · max 8 MB</small><input type="file" accept="image/png,image/webp" onchange={(e) => upload("idle", e)} /></label>
    <p class="hint">Several poses rotate every few seconds. Delete them all to go back to the shipped one.</p>
  </section>

  <section class="card">
    <h3>Alert <small>(when someone steps up and the kiosk wakes)</small></h3>
    <figure class="one"><img src={design.alert.img || SHIPPED_ALERT} alt="Alert pose" onerror={retry} /></figure>
    <label class="up">{design.alert.img ? "Replace" : "Set"} alert pose <small>PNG or WebP, transparent · max 8 MB</small><input type="file" accept="image/png,image/webp" onchange={(e) => upload("alert", e)} /></label>
    <form class="row" onsubmit={(e) => (e.preventDefault(), save({ message }))}>
      <input bind:value={message} maxlength="120" placeholder="message (optional)" disabled={!design.alert.img} />
      <button disabled={!design.alert.img || message === design.alert.message}>Save message</button>
      {#if design.alert.img}<button type="button" onclick={() => remove("alert")}>Reset to original</button>{/if}
    </form>
    <p class="hint">One pose. {design.alert.img ? "Leave the message empty to show none." : "Upload a pose to add your own message; the shipped one shows its own text."}</p>
  </section>

  <section class="card">
    <h3>Polaroid message <small>(printed under the photo, one picked at random per shot)</small></h3>
    <textarea rows="6" bind:value={captions} placeholder="one message per line"></textarea>
    <div class="row">
      <button onclick={() => save({ captions: captions.split("\n") })}>Save messages</button>
      <button onclick={() => save({ captions: [] })}>Reset</button>
    </div>
    <p class="hint">Up to 30 messages, 80 characters each. Long ones shrink to fit. Reset brings back the shipped messages.</p>
  </section>

  <section class="card">
    <h3>Position <small>(where nkob stands on the cam page)</small></h3>
    <div class="row">
      {#each PLACES as [k, label]}<button class:on={placeKey === k} onclick={() => (placeKey = k)}>{label}</button>{/each}
    </div>
    <div class="stage">
      <!-- same box model as the kiosk: a square slot, nkob centred at half size, then moved by x/y in % of its own size -->
      <img src={design.poses[0]} alt="Nkob" onerror={retry} style="transform: translateX({place[placeKey].x}%) translateY({place[placeKey].y}%) rotate({place[placeKey].r}deg) scale({place[placeKey].s});" />
    </div>
    {#each SLIDERS as [k, min, max, step]}
      <label class="slider"><span>{k} {place[placeKey][k]}</span><input type="range" {min} {max} {step} bind:value={place[placeKey][k]} /></label>
    {/each}
    <div class="row">
      <button onclick={() => save({ place })}>Save positions</button>
      {#if design.place}<button onclick={() => remove("place")}>Reset to original</button>{/if}
    </div>
    <p class="hint">The square is the camera view. Nkob slides in from outside it, so keep part of him inside. Unset = the built-in tilt.</p>
  </section>
{/if}

<style>
  .card { background: #1a1d27; border: 1px solid #2a2d37; border-radius: 10px; padding: 1rem; margin: 1rem 0; }
  .login { display: flex; flex-direction: column; gap: 0.5rem; max-width: 20rem; }
  .hint { color: #8b8fa3; font-size: 0.85rem; }
  .msg { margin-left: 0.5rem; color: #a78bfa; }
  textarea { width: 100%; max-width: 30rem; background: #0f1117; color: #e1e4ea; border: 1px solid #2a2d37; border-radius: 6px; padding: 0.35rem 0.5rem; font: inherit; }
  input, button { background: #0f1117; color: #e1e4ea; border: 1px solid #2a2d37; border-radius: 6px; padding: 0.35rem 0.5rem; font: inherit; }
  button { cursor: pointer; }
  button:hover:not(:disabled) { border-color: #a78bfa; }
  button:disabled { opacity: 0.4; cursor: default; }
  .link { background: none; border: 0; color: #a78bfa; padding: 0; }
  .up small { color: #8b8fa3; }
  .up { display: flex; flex-direction: column; gap: 0.3rem; margin: 0.75rem 0; font-size: 0.85rem; }
  .bg { max-width: 100%; max-height: 16rem; border-radius: 6px; }
  .poses { display: grid; grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr)); gap: 0.75rem; }
  figure { margin: 0; display: flex; flex-direction: column; gap: 0.4rem; align-items: center; background: #0f1117; border-radius: 8px; padding: 0.5rem; }
  figure img { max-width: 100%; max-height: 9rem; }
  .row { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; margin: 0.5rem 0; }
  .row input { flex: 1; min-width: 12rem; }
  .row .on { border-color: #a78bfa; color: #a78bfa; }
  .one { width: 12rem; }
  .stage { position: relative; width: 20rem; max-width: 100%; aspect-ratio: 1; overflow: hidden; margin: 0.75rem 0; background: #0f1117; border: 1px dashed #2a2d37; border-radius: 8px; display: flex; align-items: center; justify-content: center; }
  .stage img { max-width: 50%; max-height: 50%; transition: transform 200ms ease; }
  .slider { display: flex; flex-direction: column; font-size: 0.8rem; color: #8b8fa3; max-width: 20rem; margin: 0.3rem 0; }
  .slider input { padding: 0; }
  .del:hover:not(:disabled) { border-color: #f87171; }
</style>
