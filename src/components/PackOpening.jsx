import { useEffect, useState } from "react";
import "./PackOpening.css";

// Swap in your own data. `art` can be replaced with an <img />.
const DEMO_CARDS = [
  { id: 1, name: "Moss Golem", art: "🪨", rarity: "common", power: 24 },
  { id: 2, name: "Tide Sprite", art: "🌊", rarity: "common", power: 31 },
  { id: 3, name: "Ember Fox", art: "🦊", rarity: "rare", power: 58 },
  { id: 4, name: "Storm Owl", art: "🦉", rarity: "rare", power: 63 },
  { id: 5, name: "Void Dragon", art: "🐉", rarity: "legendary", power: 99 },
];

export default function PackOpening({ cards = DEMO_CARDS }) {
  const [stage, setStage] = useState("sealed"); // sealed | opening | reveal
  const [tear, setTear] = useState(0); // 0..1
  const [startX, setStartX] = useState(null);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    if (stage !== "opening") return;
    const t = setTimeout(() => setStage("reveal"), 900);
    return () => clearTimeout(t);
  }, [stage]);

  const open = () => {
    setTear(1);
    setStartX(null);
    setStage("opening");
  };

  const onMove = (e) => {
    if (startX === null) return;
    const width = e.currentTarget.offsetWidth;
    const p = Math.min(1, Math.abs(e.clientX - startX) / (width * 0.8));
    p >= 1 ? open() : setTear(p);
  };

  const onUp = () => {
    if (startX === null) return;
    if (tear < 0.05 || tear > 0.6) return open(); // tap, or a long enough swipe
    setTear(0);
    setStartX(null);
  };

  const advance = () => {
    if (!flipped) return setFlipped(true);
    setFlipped(false);
    setIndex(index + 1);
  };

  const reset = () => {
    setStage("sealed");
    setTear(0);
    setIndex(0);
    setFlipped(false);
  };

  const tilt = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    e.currentTarget.style.transform = `rotateY(${x * 24}deg) rotateX(${-y * 24}deg)`;
  };
  const untilt = (e) => (e.currentTarget.style.transform = "");

  const card = cards[index];
  const done = stage === "reveal" && !card;

  return (
    <div className="po">
      {stage !== "reveal" && (
        <button
          className={`pack ${stage}`}
          aria-label="Open card pack"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            setStartX(e.clientX);
          }}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={() => { setStartX(null); setTear(0); }}
          onClick={(e) => e.detail === 0 && stage === "sealed" && open()} // keyboard
        >
          <span
            className="strip"
            style={{ transform: `translate(${tear * 35}%, ${-tear * 30}px) rotate(${tear * 14}deg)` }}
          />
          <span className="glow" style={{ opacity: tear }} />
          <span className="body">
            <b>Mythic Pack</b>
            <small>Swipe or tap to tear</small>
          </span>
        </button>
      )}

      {stage === "reveal" && card && (
        <>
          <div className="stage">
            {cards.length - index > 1 && <div className="under" />}
            <button
              key={card.id}
              className={`slot ${flipped ? card.rarity : ""}`}
              onClick={advance}
              onPointerMove={tilt}
              onPointerLeave={untilt}
              aria-label={flipped ? `${card.name}, next card` : "Flip card"}
            >
              <span className={`inner ${flipped ? "flip" : ""}`}>
                <span className="face back">✦</span>
                <Face card={card} />
              </span>
            </button>
          </div>
          <p>{index + 1} of {cards.length}</p>
        </>
      )}

      {done && (
        <>
          <div className="grid">
            {cards.map((c, i) => (
              <div key={c.id} className={`mini ${c.rarity}`} style={{ animationDelay: `${i * 90}ms` }}>
                <Face card={c} />
              </div>
            ))}
          </div>
          <button className="again" onClick={reset}>Open another pack</button>
        </>
      )}
    </div>
  );
}

function Face({ card }) {
  return (
    <span className={`face front ${card.rarity}`}>
      <strong>{card.name}</strong>
      <span className="art">{card.art}</span>
      <span>{card.rarity} · {card.power}</span>
    </span>
  );
}
