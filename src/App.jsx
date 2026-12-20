import { useRef, useState } from "react";
import Scene3D from "./Scene3D.jsx";
import "./styles.css";

const API = "http://127.0.0.1:8000";
const GD_SECONDS = 600; // 10 minutes
const USER_MAX_MS = 30000; // 30 sec per user turn
const BOT_IDS = ["priya", "rahul", "ananya", "arjun", "meera", "karan"];
const INFO = {
  priya: { name: "Priya", role: "Moderator", c: "#8f9bff", g: "f" },
  rahul: { name: "Rahul", role: "Challenger", c: "#ff7a63", g: "m" },
  ananya: { name: "Ananya", role: "Analyst", c: "#3fd0d0", g: "f" },
  arjun: { name: "Arjun", role: "Supporter", c: "#f5be3c", g: "m" },
  meera: { name: "Meera", role: "Sceptic", c: "#cf95f5", g: "f" },
  karan: { name: "Karan", role: "Youth voice", c: "#66d97f", g: "m" },
  user: { name: "You", role: "Participant", c: "#f2f2f2" },
};
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

async function post(path, body = {}) {
  const r = await fetch(API + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`${path} returned ${r.status}`);
  return r.json();
}

function speak(text, id) {
  return new Promise((resolve) => {
    const p = INFO[id], n = BOT_IDS.indexOf(id);
    const en = speechSynthesis.getVoices().filter((v) => v.lang.startsWith("en"));
    const re = p.g === "f"
      ? /female|zira|heera|neerja|samantha|aria|jenny|hazel|susan|veena|swara/i
      : /\bmale\b|david|mark|ravi|prabhat|guy|george|james|rishi|daniel/i;
    const pool = en.filter((v) => re.test(v.name));
    const list = pool.length ? pool : en;
    const u = new SpeechSynthesisUtterance(text);
    if (list.length) u.voice = list[Math.floor(n / 2) % list.length];
    u.pitch = (p.g === "f" ? 1.1 : 0.85) + (n % 3) * 0.06;
    u.rate = 0.95 + (n % 2) * 0.1;
    const safety = setTimeout(resolve, Math.max(4000, text.length * 90));
    u.onend = u.onerror = () => { clearTimeout(safety); resolve(); };
    speechSynthesis.speak(u);
  });
}

export default function App() {
  const [phase, setPhase] = useState("home"); // home | running | score
  const [count, setCount] = useState(4);
  const [me, setMe] = useState("f");
  const [ids, setIds] = useState([]);
  const [topic, setTopic] = useState("");
  const [active, setActive] = useState(null);
  const [lines, setLines] = useState([]);
  const [interim, setInterim] = useState("");
  const [timeLeft, setTimeLeft] = useState(GD_SECONDS);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const stopRef = useRef(false);
  const stopListen = useRef(null);
  const log = useRef([]);
  const userTurns = useRef([]);
  const botSecs = useRef(0);
  const topicRef = useRef("");

  function addLine(speaker, text) {
    log.current.push({ speaker: INFO[speaker].name, id: speaker, text });
    setLines([...log.current]);
  }

  async function botTurn(id, mode = "normal") {
    const { text } = await post("/turn", { topic: topicRef.current, bot: id, mode, transcript: log.current });
    addLine(id, text);
    setActive(id);
    const t0 = Date.now();
    await speak(text, id);
    botSecs.current += (Date.now() - t0) / 1000;
    setActive(null);
  }

  function userTurn() {
    return new Promise((resolve) => {
      setActive("user");
      setInterim("");
      const start = Date.now();
      let finalText = "";
      const rec = new SR();
      rec.lang = "en-IN";
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = (e) => {
        let live = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const r = e.results[i];
          if (r.isFinal) finalText += r[0].transcript + " ";
          else live += r[0].transcript;
        }
        setInterim(finalText + live);
      };
      const timer = setTimeout(() => rec.stop(), USER_MAX_MS);
      rec.onend = () => {
        clearTimeout(timer);
        stopListen.current = null;
        const text = finalText.trim();
        if (text) {
          userTurns.current.push({ text, seconds: (Date.now() - start) / 1000 });
          addLine("user", text);
        }
        setInterim("");
        setActive(null);
        resolve();
      };
      stopListen.current = () => rec.stop();
      try { rec.start(); } catch { rec.onend(); }
    });
  }

  async function startGD() {
    if (!SR) { setError("Speech recognition needs Chrome or Edge."); return; }
    const group = BOT_IDS.slice(0, count);
    const talkers = group.filter((i) => i !== "priya");
    setError(""); setIds(group);
    stopRef.current = false;
    log.current = []; userTurns.current = []; botSecs.current = 0;
    setLines([]); setResult(null); setTimeLeft(GD_SECONDS); setPhase("running");

    const t0 = Date.now();
    const tick = setInterval(() => setTimeLeft(Math.max(0, GD_SECONDS - Math.floor((Date.now() - t0) / 1000))), 1000);
    try {
      const t = await post("/topic");
      topicRef.current = t.topic;
      setTopic(t.topic);
      await botTurn("priya", "open");

      let b = 0, since = 0;
      while (!stopRef.current && (Date.now() - t0) / 1000 < GD_SECONDS) {
        if (since >= Math.min(2, talkers.length)) { await userTurn(); since = 0; }
        else { await botTurn(talkers[b++ % talkers.length]); since++; }
      }
      await botTurn("priya", "close");
      setResult(await post("/score", { topic: topicRef.current, user_turns: userTurns.current, bot_seconds: botSecs.current }));
      setPhase("score");
    } catch (e) {
      console.error(e);
      setError(`${e.message}. Is uvicorn running on port 8000?`);
      setPhase("home");
    } finally {
      clearInterval(tick);
    }
  }

  function endGD() {
    stopRef.current = true;
    speechSynthesis.cancel();
    stopListen.current?.();
  }

  if (phase === "home") {
    return (
      <main className="setup">
        <h1>GD Room</h1>
        <p>Practise a group discussion with AI people who talk back, then get scored.</p>
        <div className="floor"><Scene3D ids={BOT_IDS.slice(0, count)} me={me} active={null} info={INFO} /></div>
        <div className="row"><span>AI participants</span>
          {[2, 3, 4, 5, 6].map((n) => (
            <button key={n} className={`chip ${count === n ? "on" : ""}`} onClick={() => setCount(n)}>{n}</button>
          ))}
        </div>
        <div className="row"><span>Your avatar</span>
          <button className={`chip ${me === "f" ? "on" : ""}`} onClick={() => setMe("f")}>Girl</button>
          <button className={`chip ${me === "m" ? "on" : ""}`} onClick={() => setMe("m")}>Boy</button>
        </div>
        <button className="primary start" onClick={startGD}>Start GD</button>
        {error && <p className="error">{error}</p>}
      </main>
    );
  }

  if (phase === "score" && result) {
    return (
      <main className="score">
        <h1>Your scorecard</h1>
        <p className="topic">{topicRef.current}</p>
        <div className="big">{result.overall}<span>/10</span></div>
        {Object.entries(result.metrics).map(([k, v]) => (
          <div key={k} className="metric">
            <div className="mrow"><span>{k}</span><b>{v}/10</b></div>
            <div className="bar"><i style={{ width: `${v * 10}%` }} /></div>
          </div>
        ))}
        <p className="muted">{result.stats.words} words, {result.stats.wpm} words per minute, {result.stats.fillers} filler words</p>
        <h2>How to improve</h2>
        <ul>{result.tips.map((t, i) => <li key={i}>{t}</li>)}</ul>
        <button className="primary" onClick={() => setPhase("home")}>Play again</button>
      </main>
    );
  }

  const mm = String(Math.floor(timeLeft / 60)).padStart(2, "0");
  const ss = String(timeLeft % 60).padStart(2, "0");

  return (
    <main className="room">
      <section className="stage">
        <header>
          <p className="topic">{topic || "Picking a topic…"}</p>
          <span className="clock">{mm}:{ss}</span>
        </header>

        <div className="floor"><Scene3D ids={ids} me={me} active={active} info={INFO} /></div>

        <div className="controls">
          {active === "user" && <button className="primary" onClick={() => stopListen.current?.()}>Done speaking</button>}
          <button onClick={endGD}>End GD and score me</button>
        </div>
      </section>

      <aside className="transcript">
        <h2>Transcript</h2>
        {lines.map((l, i) => (
          <p key={i}><b style={{ color: INFO[l.id].c }}>{l.speaker}</b> {l.text}</p>
        ))}
        {interim && <p className="live"><b>You</b> {interim}</p>}
      </aside>
    </main>
  );
}
