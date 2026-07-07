import React, { useState, useEffect, useCallback } from "react";
import "./App.css";

//had to add in case we r not able to access the api 
const BACKUP_WORDS = ["REACT","HELLO","BRISK","EAGLE","STOOP","STEAK","MONEY","MOTOR","WOMAN","UNITY","DAILY","CROWD","PARTY","HAPPY","NIGHT","BRUSH","HEART","GLASS","TRAIN","JELLY"];

const WORD_LENGTH = 5;
const MAX_GUESSES = 6;
const POOL_SIZE = 100;

const KEY_ROWS = [
  ["Q","W","E","R","T","Y","U","I","O","P"],
  ["A","S","D","F","G","H","J","K","L"],
  ["ENTER","Z","X","C","V","B","N","M","BACK"],
];

const STATUS_RANK = { correct: 3, present: 2, absent: 1 };

const pickRandom = (list) => list[Math.floor(Math.random() * list.length)];

export default function App() {
  const [wordPool, setWordPool] = useState([]);
  const [poolLoading, setPoolLoading] = useState(true);
  const [targetWord, setTargetWord] = useState("");
  const [guesses, setGuesses] = useState([]);
  const [current, setCurrent] = useState("");
  const [status, setStatus] = useState("playing");
  const [shake, setShake] = useState(false);
  const [toast, setToast] = useState("");
  const [reveal, setReveal] = useState(-1); 
  const [checking, setChecking] = useState(false);
  const [revealing, setRevealing] = useState(false);
  const dictCache = React.useRef(new Map());


  const fetchWordPool = useCallback(async () => {
    setPoolLoading(true);
    try {
      const res = await fetch(
        `https://random-word-api.herokuapp.com/word?number=${POOL_SIZE}&length=${WORD_LENGTH}`
      );
      const data = await res.json();
      const clean = [...new Set(data.map((w) => w.toUpperCase()))].filter((w) =>
        new RegExp(`^[A-Z]{${WORD_LENGTH}}$`).test(w)
      );
      const pool = clean.length ? clean : BACKUP_WORDS;
      setWordPool(pool);
      setTargetWord(pickRandom(pool));
    } catch (err) {
      setWordPool(BACKUP_WORDS);
      setTargetWord(pickRandom(BACKUP_WORDS));
    } finally {
      setPoolLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWordPool();
  }, [fetchWordPool]);

  const isRealWord = useCallback(
    async (word) => {
      if (dictCache.current.has(word)) return dictCache.current.get(word);

      if (wordPool.includes(word)) {
        dictCache.current.set(word, true);
        return true;
      }

      try {
        const res = await fetch(
          `https://api.dictionaryapi.dev/api/v2/entries/en/${word.toLowerCase()}`
        );
        const valid = res.ok;
        dictCache.current.set(word, valid);
        return valid;
      } catch (err) {
         
         return true;
      }
    },
    [wordPool]
  );

    const getLetterStatus = useCallback((char, index, word) => {
    if (word[index] === char) return "correct";
    if (word.includes(char)) return "present";
    return "absent";
  }, []);

    const keyStatuses = React.useMemo(() => {
     const map = {};
         guesses.forEach((guess) => {
           guess.split("").forEach((char, i) => {
            const s = getLetterStatus(char, i, targetWord);
        if (!map[char] || STATUS_RANK[s] > STATUS_RANK[map[char]]) {
          map[char] = s;
        }
      });
    });
    return map;
  }, [guesses, targetWord, getLetterStatus]);

  const showToast = (msg) => {
    setToast(msg);
    window.clearTimeout(showToast._t);
    showToast._t = window.setTimeout(() => setToast(""), 1400);
  };

  const triggerShake = () => {
    setShake(true);
    window.setTimeout(() => setShake(false), 420);
  };

  const submitGuess = useCallback(async () => {
    if (checking) return;

    if (current.length !== WORD_LENGTH) {
      showToast("Not enough letters");
      triggerShake();
      return;
    }

    setChecking(true);
    const valid = await isRealWord(current);
    setChecking(false);

    if (!valid) {
      showToast("Not in dictionary");
      triggerShake();
      return;
    }

    const newGuesses = [...guesses, current];
    setReveal(newGuesses.length - 1);
    setGuesses(newGuesses);
    setCurrent("");
    setRevealing(true);

    const won = current === targetWord;
    const lost = !won && newGuesses.length === MAX_GUESSES;

    window.setTimeout(() => {
      setRevealing(false);
      if (won) {
        setStatus("won");
        showToast(["Genius", "Magnificent", "Impressive", "Splendid", "Great", "Phew"][newGuesses.length - 1] || "You won");
      } else if (lost) {
        setStatus("lost");
      }
    }, WORD_LENGTH * 220 + 200);
  }, [current, guesses, targetWord, checking, isRealWord]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (status !== "playing" || checking || revealing) return;

      if (e.key === "Enter") {
        submitGuess();
      } else if (e.key === "Backspace") {
        setCurrent((prev) => prev.slice(0, -1));
      } else if (/^[A-Za-z]$/.test(e.key)) {
        setCurrent((prev) => (prev.length < WORD_LENGTH ? prev + e.key.toUpperCase() : prev));
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [status, submitGuess, checking, revealing]);

  const handleVirtualKey = (key) => {
    if (status !== "playing" || checking || revealing) return;
    if (key === "ENTER") {
      submitGuess();
    } else if (key === "BACK") {
      setCurrent((prev) => prev.slice(0, -1));
    } else {
      setCurrent((prev) => (prev.length < WORD_LENGTH ? prev + key : prev));
    }
  };

  const emptyRows =
    guesses.length < MAX_GUESSES
      ? Array.from({ length: MAX_GUESSES - 1 - guesses.length })
      : [];

  const reStart = () => {
    setGuesses([]);
    setCurrent("");
    setStatus("playing");
    setReveal(-1);
    setToast("");
    setRevealing(false);
    if (wordPool.length) {
      setTargetWord(pickRandom(wordPool));
    } else {
      fetchWordPool();
    }
  };

  if (poolLoading) {
    return (
      <div className="app-container">
        <h1 className="heading">WORDLE</h1>
        <p className="checking-label">Fetching words…</p>
      </div>
    );
  }

  return (
    <div className="app-container">
      <h1 className="heading">WORDLE</h1>

      <div className={`toast-area ${toast ? "visible" : ""}`}>
        {toast && <div className="toast">{toast}</div>}
      </div>

      <div className="grid">
        {guesses.map((guess, i) => (
          <CompletedRow
            key={i}
            guess={guess}
            targetWord={targetWord}
            animate={i === reveal}
          />
        ))}

        {status === "playing" && !revealing && (
          <CurrentRow guess={current} shake={shake} />
        )}

        {emptyRows.map((_, i) => (
          <EmptyRow key={i} />
        ))}
      </div>

      {status === "won" && (
        <div className="message-box">
          <h3>You won in {guesses.length} {guesses.length === 1 ? "try" : "tries"}!</h3>
          <button className="button-92" onClick={reStart}>PLAY AGAIN</button>
        </div>
      )}
      {status === "lost" && (
        <div className="message-box">
          <h3>The word was {targetWord}</h3>
          <button className="button-92" onClick={reStart}>PLAY AGAIN</button>
        </div>
      )}

      {checking && <p className="checking-label">Checking…</p>}

      <Keyboard keyStatuses={keyStatuses} onKey={handleVirtualKey} disabled={status !== "playing" || checking || revealing} />
    </div>
  );
}

function CompletedRow({ guess, targetWord, animate }) {
  const getStatus = (char, index) => {
    if (targetWord[index] === char) return "correct";
    if (targetWord.includes(char)) return "present";
    return "absent";
  };

  return (
    <div className="row">
      {guess.split("").map((char, i) => (
        <div
          key={i}
          className={`cell revealed ${getStatus(char, i)} ${animate ? "flip" : ""}`}
          style={animate ? { animationDelay: `${i * 220}ms` } : undefined}
        >
          <span className="cell-inner">{char}</span>
        </div>
      ))}
    </div>
  );
}

function CurrentRow({ guess, shake }) {
  const splitGuess = guess.split("");
  const emptyCells = Array.from({ length: WORD_LENGTH - splitGuess.length });

  return (
    <div className={`row ${shake ? "shake" : ""}`}>
      {splitGuess.map((char, i) => (
        <div key={i} className="cell filled">
          {char}
        </div>
      ))}
      {emptyCells.map((_, i) => (
        <div key={i} className="cell"></div>
      ))}
    </div>
  );
}

function EmptyRow() {
  const emptyCells = Array.from({ length: WORD_LENGTH });
  return (
    <div className="row">
      {emptyCells.map((_, i) => (
        <div key={i} className="cell"></div>
      ))}
    </div>
  );
}

function Keyboard({ keyStatuses, onKey, disabled }) {
  return (
    <div className="keyboard">
      {KEY_ROWS.map((row, i) => (
        <div className="keyboard-row" key={i}>
          {row.map((key) => {
            const isWide = key === "ENTER" || key === "BACK";
            const status = keyStatuses[key];
            return (
              <button
                key={key}
                className={`key ${isWide ? "key-wide" : ""} ${status || ""}`}
                onClick={() => onKey(key)}
                disabled={disabled}
              >
                {key === "BACK" ? "⌫" : key}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}