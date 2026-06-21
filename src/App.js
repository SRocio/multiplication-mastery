import React, { useState, useEffect, useCallback, useRef } from 'react';
import './App.css';

const STORAGE_KEY = 'multiplication-mastery-data';
const GRID_SIZE = 12;

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : { students: {} };
  } catch { return { students: {} }; }
}

function saveData(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function getStudentData(data, name) {
  if (!data.students[name]) {
    data.students[name] = {
      enabledFacts: {},
      progress: {},
    };
  }
  return data.students[name];
}

function factKey(a, b) { return `${a}x${b}`; }

function getProgress(student, a, b) {
  return student.progress[factKey(a, b)] || { correct: 0, streak: 0, totalTime: 0, attempts: 0 };
}

function getMasteryLevel(prog) {
  if (!prog || prog.attempts === 0) return 'none';
  const avgTime = prog.totalTime / prog.attempts;
  if (prog.streak >= 5 && avgTime < 3000) return 'mastered';
  if (prog.correct > 0) return 'learning';
  return 'none';
}

function App() {
  const [data, setData] = useState(loadData);
  const [currentStudent, setCurrentStudent] = useState(null);
  const [screen, setScreen] = useState('studentSelect');
  const [newName, setNewName] = useState('');

  useEffect(() => { saveData(data); }, [data]);

  const updateStudent = useCallback((fn) => {
    setData(prev => {
      const next = JSON.parse(JSON.stringify(prev));
      fn(getStudentData(next, currentStudent));
      return next;
    });
  }, [currentStudent]);

  const student = currentStudent ? getStudentData(data, currentStudent) : null;
  const goHome = () => setScreen('home');

  if (screen === 'studentSelect') {
    return (
      <div className="app">
        <div className="student-select">
          <h1>Multiplication Mastery</h1>
          <p className="subtitle">Choose a learner to get started</p>
          <div className="student-list">
            {Object.keys(data.students).map(name => (
              <button key={name} className="student-chip" onClick={() => { setCurrentStudent(name); setScreen('home'); }}>
                {name}
              </button>
            ))}
          </div>
          <div className="new-student-form">
            <input
              placeholder="New name..."
              value={newName}
              onChange={e => setNewName(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && newName.trim()) {
                  setData(prev => {
                    const next = { ...prev, students: { ...prev.students } };
                    getStudentData(next, newName.trim());
                    return next;
                  });
                  setCurrentStudent(newName.trim());
                  setNewName('');
                  setScreen('home');
                }
              }}
            />
            <button className="btn btn-primary" onClick={() => {
              if (!newName.trim()) return;
              setData(prev => {
                const next = { ...prev, students: { ...prev.students } };
                getStudentData(next, newName.trim());
                return next;
              });
              setCurrentStudent(newName.trim());
              setNewName('');
              setScreen('home');
            }}>Add</button>
          </div>
        </div>
      </div>
    );
  }

  if (screen === 'home') {
    const items = [
      { icon: '🎯', label: 'Fact Toggles', screen: 'factToggles' },
      { icon: '🔢', label: 'Skip Counting', screen: 'skipCounting' },
      { icon: '⬜', label: 'Array Builder', screen: 'arrayViz' },
      { icon: '🔗', label: 'Relationships', screen: 'relationships' },
      { icon: '⚡', label: 'Quiz', screen: 'quiz' },
      { icon: '📊', label: 'Progress', screen: 'dashboard' },
    ];
    return (
      <div className="app">
        <div className="home-header">
          <button className="back-btn" onClick={() => { setCurrentStudent(null); setScreen('studentSelect'); }}>
            ← Switch learner
          </button>
          <h1>Hi, <span className="student-name">{currentStudent}</span>!</h1>
        </div>
        <div className="home-menu">
          {items.map(it => (
            <button key={it.screen} className="menu-card" onClick={() => setScreen(it.screen)}>
              <span className="icon">{it.icon}</span>
              <span className="label">{it.label}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <button className="back-btn" onClick={goHome}>← Back</button>
      {screen === 'factToggles' && <FactToggles student={student} updateStudent={updateStudent} />}
      {screen === 'skipCounting' && <SkipCounting />}
      {screen === 'arrayViz' && <ArrayVisualizer />}
      {screen === 'relationships' && <RelationshipTrainer student={student} />}
      {screen === 'quiz' && <QuizMode student={student} updateStudent={updateStudent} />}
      {screen === 'dashboard' && <Dashboard student={student} />}
    </div>
  );
}

function FactToggles({ student, updateStudent }) {
  const isEnabled = (a, b) => student.enabledFacts[factKey(a, b)] || false;

  const toggle = (a, b) => {
    updateStudent(s => {
      const k = factKey(a, b);
      s.enabledFacts[k] = !s.enabledFacts[k];
      const k2 = factKey(b, a);
      s.enabledFacts[k2] = s.enabledFacts[k];
    });
  };

  const toggleRow = (row) => {
    updateStudent(s => {
      const allOn = [...Array(GRID_SIZE)].every((_, c) => s.enabledFacts[factKey(row, c + 1)]);
      for (let c = 1; c <= GRID_SIZE; c++) {
        s.enabledFacts[factKey(row, c)] = !allOn;
        s.enabledFacts[factKey(c, row)] = !allOn;
      }
    });
  };

  const toggleCol = (col) => {
    updateStudent(s => {
      const allOn = [...Array(GRID_SIZE)].every((_, r) => s.enabledFacts[factKey(r + 1, col)]);
      for (let r = 1; r <= GRID_SIZE; r++) {
        s.enabledFacts[factKey(r, col)] = !allOn;
        s.enabledFacts[factKey(col, r)] = !allOn;
      }
    });
  };

  const setPreset = (filter) => {
    updateStudent(s => {
      for (let a = 1; a <= GRID_SIZE; a++)
        for (let b = 1; b <= GRID_SIZE; b++)
          s.enabledFacts[factKey(a, b)] = filter(a, b);
    });
  };

  const enabledCount = Object.values(student.enabledFacts).filter(Boolean).length;

  return (
    <div>
      <h2 className="screen-title">Fact Toggles</h2>
      <p style={{ textAlign: 'center', color: 'var(--text-light)', marginBottom: 12, fontWeight: 600, fontSize: '0.9rem' }}>
        {enabledCount} facts enabled — tap cells to toggle, tap headers for whole row/column
      </p>
      <div className="fact-grid-controls">
        <button className="btn btn-sm btn-secondary" onClick={() => setPreset((a, b) => [0,1,2,5,10].includes(a) || [0,1,2,5,10].includes(b))}>
          Anchor Facts
        </button>
        <button className="btn btn-sm btn-secondary" onClick={() => setPreset(() => true)}>Enable All</button>
        <button className="btn btn-sm btn-secondary" onClick={() => setPreset(() => false)}>Clear All</button>
      </div>
      <div className="fact-grid-wrapper">
        <div className="fact-grid" style={{ gridTemplateColumns: `36px repeat(${GRID_SIZE}, 1fr)` }}>
          <div className="header-cell">×</div>
          {[...Array(GRID_SIZE)].map((_, i) => (
            <button key={i} className="header-cell header-clickable" onClick={() => toggleCol(i + 1)}>
              {i + 1}
            </button>
          ))}
          {[...Array(GRID_SIZE)].map((_, r) => (
            <React.Fragment key={r}>
              <button className="header-cell header-clickable" onClick={() => toggleRow(r + 1)}>
                {r + 1}
              </button>
              {[...Array(GRID_SIZE)].map((_, c) => {
                const a = r + 1, b = c + 1;
                const en = isEnabled(a, b);
                return (
                  <button
                    key={c}
                    className={`fact-cell ${en ? 'enabled' : 'disabled'}`}
                    onClick={() => toggle(a, b)}
                    title={`${a} × ${b} = ${a * b}`}
                  >
                    {a * b}
                  </button>
                );
              })}
            </React.Fragment>
          ))}
        </div>
      </div>
    </div>
  );
}

function SkipCounting() {
  const [by, setBy] = useState(2);
  const [speed, setSpeed] = useState(1000);
  const [playing, setPlaying] = useState(false);
  const [currentIdx, setCurrentIdx] = useState(-1);
  const timerRef = useRef(null);
  const idxRef = useRef(0);

  const maxVal = by * 12;
  const numbers = [];
  for (let i = 1; i <= maxVal; i++) numbers.push(i);
  const seq = [];
  for (let i = by; i <= maxVal; i += by) seq.push(i);
  const highlights = new Set(seq);

  const stopPlaying = useCallback(() => {
    setPlaying(false);
    setCurrentIdx(-1);
    clearInterval(timerRef.current);
  }, []);

  useEffect(() => {
    if (!playing) return;
    idxRef.current = 0;
    setCurrentIdx(seq[0]);

    timerRef.current = setInterval(() => {
      idxRef.current++;
      if (idxRef.current >= seq.length) {
        stopPlaying();
        return;
      }
      setCurrentIdx(seq[idxRef.current]);
    }, speed);

    return () => clearInterval(timerRef.current);
  }, [playing, by, speed, seq, stopPlaying]);

  return (
    <div>
      <h2 className="screen-title">Skip Counting</h2>
      <div className="skip-counting-controls">
        <label style={{ fontWeight: 600 }}>Count by:</label>
        <select value={by} onChange={e => { setBy(+e.target.value); stopPlaying(); }}
          style={{ padding: '8px 12px', borderRadius: 'var(--radius-sm)', border: '2px solid var(--border)', fontWeight: 600, fontSize: '1rem', minHeight: 40 }}>
          {[2,3,4,5,6,7,8,9,10,11,12].map(n => <option key={n} value={n}>{n}s</option>)}
        </select>
        <div className="speed-control">
          <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Speed:</span>
          <input type="range" min={300} max={2000} step={100} value={speed}
            onChange={e => setSpeed(+e.target.value)} />
        </div>
        <button className={`btn btn-sm ${playing ? 'btn-accent' : 'btn-primary'}`}
          onClick={() => { if (playing) stopPlaying(); else setPlaying(true); }}>
          {playing ? 'Stop' : 'Play'}
        </button>
      </div>
      <div className="number-line">
        {numbers.map(n => {
          const isHL = highlights.has(n);
          const isCurrent = n === currentIdx;
          const isPast = playing && isHL && currentIdx > 0 && n < currentIdx;
          return (
            <div key={n} className={`number-dot ${isCurrent ? 'highlighted' : isPast ? 'past' : ''}`}
              style={!isHL && !isCurrent ? { opacity: 0.3, transform: 'scale(0.8)' } : {}}>
              {n}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ArrayVisualizer() {
  const [rows, setRows] = useState(3);
  const [cols, setCols] = useState(4);

  return (
    <div>
      <h2 className="screen-title">Array Builder</h2>
      <div className="array-layout">
        <div className="array-top-slider">
          <span className="slider-value">{cols}</span>
          <input type="range" min={1} max={12} value={cols}
            onChange={e => setCols(+e.target.value)}
            className="big-slider" />
          <span className="slider-end-label">Columns</span>
        </div>
        <div className="array-body">
          <div className="array-left-slider">
            <span className="slider-value">{rows}</span>
            <input type="range" min={1} max={12} value={rows}
              onChange={e => setRows(+e.target.value)}
              className="big-slider vertical-slider" />
            <span className="slider-end-label">Rows</span>
          </div>
          <div className="array-display">
            <div className="array-grid" style={{ gridTemplateColumns: `repeat(${cols}, 28px)` }}>
              {[...Array(rows * cols)].map((_, i) => <div key={i} className="array-dot" />)}
            </div>
          </div>
        </div>
        <div className="product-display">{rows} × {cols} = {rows * cols}</div>
      </div>
    </div>
  );
}

function RelationshipTrainer({ student }) {
  const [problem, setProblem] = useState(null);
  const [answer, setAnswer] = useState('');
  const [feedback, setFeedback] = useState(null);
  const inputRef = useRef(null);

  const generateProblem = useCallback(() => {
    const strategies = [];
    const enabled = [];
    for (let a = 1; a <= GRID_SIZE; a++)
      for (let b = 1; b <= GRID_SIZE; b++)
        if (student.enabledFacts[factKey(a, b)]) enabled.push([a, b]);

    if (enabled.length === 0) {
      for (let a = 2; a <= GRID_SIZE; a++)
        for (let b = 2; b <= GRID_SIZE; b++)
          enabled.push([a, b]);
    }

    for (const [a, b] of enabled) {
      if (a <= 6 && a * 2 <= GRID_SIZE) {
        strategies.push({
          type: 'Doubling',
          known: [a, b],
          question: [a * 2, b],
          hint: `If ${a}×${b}=${a*b}, what's ${a*2}×${b}?`,
          answer: a * 2 * b,
        });
      }
      if (a !== b) {
        strategies.push({
          type: 'Commutative',
          known: [a, b],
          question: [b, a],
          hint: `${a}×${b} = ${b}×${a}`,
          prompt: `${b}×${a} = ?`,
          answer: a * b,
        });
      }
    }

    if (strategies.length === 0) return;
    const pick = strategies[Math.floor(Math.random() * strategies.length)];
    setProblem(pick);
    setAnswer('');
    setFeedback(null);
    setTimeout(() => inputRef.current?.focus(), 100);
  }, [student]);

  useEffect(() => { generateProblem(); }, [generateProblem]);

  const checkAnswer = () => {
    if (!problem || answer === '') return;
    const correct = parseInt(answer) === problem.answer;
    setFeedback(correct ? 'correct' : 'incorrect');
    if (correct) {
      setTimeout(generateProblem, 1200);
    }
  };

  if (!problem) return <div className="screen-title">Enable some facts first!</div>;

  return (
    <div>
      <h2 className="screen-title">Relationship Trainer</h2>
      <div className="relationship-card">
        <div className="strategy-label">{problem.type}</div>
        <div className="known-fact">{problem.hint}</div>
        <div className="question">{problem.prompt || `${problem.question[0]} × ${problem.question[1]} = ?`}</div>
        <div className="answer-input">
          <input
            ref={inputRef}
            type="number"
            inputMode="numeric"
            value={answer}
            onChange={e => setAnswer(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && checkAnswer()}
            placeholder="?"
          />
          <button className="btn btn-primary btn-sm" onClick={checkAnswer}>Check</button>
        </div>
        <div className={`feedback-msg ${feedback || ''}`}>
          {feedback === 'correct' && '✓ Great job!'}
          {feedback === 'incorrect' && `✗ It's ${problem.answer}. Try another!`}
        </div>
        {feedback === 'incorrect' && (
          <button className="btn btn-sm btn-secondary" style={{ marginTop: 12 }} onClick={generateProblem}>
            Next →
          </button>
        )}
      </div>
    </div>
  );
}

function QuizMode({ student, updateStudent }) {
  const [phase, setPhase] = useState('setup');
  const [questions, setQuestions] = useState([]);
  const [qIdx, setQIdx] = useState(0);
  const [answer, setAnswer] = useState('');
  const [results, setResults] = useState([]);
  const [startTime, setStartTime] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const inputRef = useRef(null);
  const timerRef = useRef(null);

  const startQuiz = useCallback(() => {
    const enabled = [];
    for (let a = 1; a <= GRID_SIZE; a++)
      for (let b = a; b <= GRID_SIZE; b++)
        if (student.enabledFacts[factKey(a, b)]) enabled.push([a, b]);

    if (enabled.length < 3) {
      for (let a = 2; a <= GRID_SIZE; a++)
        for (let b = a; b <= GRID_SIZE; b++)
          enabled.push([a, b]);
    }

    const mastered = [];
    const learning = [];
    for (const [a, b] of enabled) {
      const prog = getProgress(student, a, b);
      if (getMasteryLevel(prog) === 'mastered') mastered.push([a, b]);
      else learning.push([a, b]);
    }

    const count = 8;
    const newCount = Math.min(Math.ceil(count * 0.3), learning.length);
    const knownCount = Math.min(count - newCount, mastered.length);
    const remaining = count - newCount - knownCount;

    const shuffle = arr => [...arr].sort(() => Math.random() - 0.5);
    const picked = [
      ...shuffle(learning).slice(0, newCount + remaining),
      ...shuffle(mastered).slice(0, knownCount),
    ];

    const qs = shuffle(picked).map(([a, b]) => {
      const swap = Math.random() > 0.5;
      return { a: swap ? b : a, b: swap ? a : b };
    });

    setQuestions(qs.length > 0 ? qs : shuffle(enabled).slice(0, count).map(([a,b]) => ({a,b})));
    setQIdx(0);
    setResults([]);
    setPhase('playing');
    setStartTime(Date.now());
    setElapsed(0);
    setTimeout(() => inputRef.current?.focus(), 100);
  }, [student]);

  useEffect(() => {
    if (phase !== 'playing') return;
    timerRef.current = setInterval(() => setElapsed(Date.now() - startTime), 100);
    return () => clearInterval(timerRef.current);
  }, [phase, startTime]);

  const submitAnswer = () => {
    if (answer === '' || !questions[qIdx]) return;
    const q = questions[qIdx];
    const correct = parseInt(answer) === q.a * q.b;
    const time = Date.now() - startTime - results.reduce((s, r) => s + r.time, 0);

    const newResults = [...results, { a: q.a, b: q.b, correct, time, given: parseInt(answer) }];
    setResults(newResults);

    updateStudent(s => {
      const k = factKey(q.a, q.b);
      if (!s.progress[k]) s.progress[k] = { correct: 0, streak: 0, totalTime: 0, attempts: 0 };
      const p = s.progress[k];
      p.attempts++;
      p.totalTime += time;
      if (correct) { p.correct++; p.streak++; }
      else { p.streak = 0; }
      const k2 = factKey(q.b, q.a);
      s.progress[k2] = { ...p };
    });

    if (qIdx + 1 >= questions.length) {
      setPhase('results');
      clearInterval(timerRef.current);
    } else {
      setQIdx(qIdx + 1);
      setAnswer('');
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  };

  if (phase === 'setup') {
    return (
      <div>
        <h2 className="screen-title">Quiz Time</h2>
        <div style={{ textAlign: 'center' }}>
          <p style={{ color: 'var(--text-light)', marginBottom: 20, fontWeight: 600 }}>
            8 quick questions mixing what you know with what you're learning
          </p>
          <button className="btn btn-primary" onClick={startQuiz}>Start Quiz</button>
        </div>
      </div>
    );
  }

  if (phase === 'results') {
    const correctCount = results.filter(r => r.correct).length;
    const avgTime = (results.reduce((s, r) => s + r.time, 0) / results.length / 1000).toFixed(1);
    return (
      <div className="quiz-container">
        <h2 className="screen-title">Quiz Complete!</h2>
        <div className="quiz-results card">
          <div className="quiz-stats">
            <div className="quiz-stat">
              <div className="value" style={{ color: 'var(--success)' }}>{correctCount}/{results.length}</div>
              <div className="label">Correct</div>
            </div>
            <div className="quiz-stat">
              <div className="value" style={{ color: 'var(--primary)' }}>{avgTime}s</div>
              <div className="label">Avg Time</div>
            </div>
          </div>
          {results.map((r, i) => (
            <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border)', fontWeight: 600, fontSize: '0.9rem' }}>
              <span>{r.a} × {r.b} = {r.a * r.b}</span>
              <span style={{ color: r.correct ? 'var(--success)' : 'var(--accent)' }}>
                {r.correct ? '✓' : `✗ (you said ${r.given})`} — {(r.time / 1000).toFixed(1)}s
              </span>
            </div>
          ))}
          <button className="btn btn-primary" style={{ marginTop: 20, width: '100%' }} onClick={() => setPhase('setup')}>
            Try Again
          </button>
        </div>
      </div>
    );
  }

  const q = questions[qIdx];
  return (
    <div className="quiz-container">
      <h2 className="screen-title">Quiz</h2>
      <div className="quiz-progress">
        {questions.map((_, i) => (
          <div key={i} className={`dot ${i < results.length ? (results[i].correct ? 'correct' : 'incorrect') : i === qIdx ? 'current' : ''}`} />
        ))}
      </div>
      <div className="card quiz-question">
        <div className="quiz-timer">{(elapsed / 1000).toFixed(1)}s</div>
        <div className="fact">{q.a} × {q.b} = ?</div>
        <div className="quiz-answer-input">
          <input
            ref={inputRef}
            type="number"
            inputMode="numeric"
            value={answer}
            onChange={e => setAnswer(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && submitAnswer()}
            placeholder="?"
            autoFocus
          />
          <button className="btn btn-primary" onClick={submitAnswer}>→</button>
        </div>
      </div>
    </div>
  );
}

function Dashboard({ student }) {
  return (
    <div>
      <h2 className="screen-title">Progress Dashboard</h2>
      <div className="dashboard-grid-wrapper">
        <div className="dashboard-grid" style={{ gridTemplateColumns: `36px repeat(${GRID_SIZE}, 1fr)` }}>
          <div className="header-cell" style={{ fontWeight: 800, fontSize: '0.75rem', color: 'var(--text-light)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>×</div>
          {[...Array(GRID_SIZE)].map((_, i) => (
            <div key={i} className="header-cell" style={{ fontWeight: 800, fontSize: '0.75rem', color: 'var(--text-light)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{i + 1}</div>
          ))}
          {[...Array(GRID_SIZE)].map((_, r) => (
            <React.Fragment key={r}>
              <div className="header-cell" style={{ fontWeight: 800, fontSize: '0.75rem', color: 'var(--text-light)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{r + 1}</div>
              {[...Array(GRID_SIZE)].map((_, c) => {
                const a = r + 1, b = c + 1;
                const prog = getProgress(student, a, b);
                const level = getMasteryLevel(prog);
                const bg = level === 'mastered' ? 'var(--mastery-mastered)' : level === 'learning' ? 'var(--mastery-learning)' : 'var(--mastery-none)';
                return (
                  <div key={c} className="dashboard-cell" style={{ background: bg, color: level === 'none' ? 'var(--text-light)' : 'white' }}
                    title={`${a}×${b}: ${prog.attempts} attempts, ${prog.correct} correct, streak: ${prog.streak}`}>
                    {a * b}
                  </div>
                );
              })}
            </React.Fragment>
          ))}
        </div>
      </div>
      <div className="legend">
        <div className="legend-item"><div className="legend-dot" style={{ background: 'var(--mastery-none)' }} /> Not started</div>
        <div className="legend-item"><div className="legend-dot" style={{ background: 'var(--mastery-learning)' }} /> Learning</div>
        <div className="legend-item"><div className="legend-dot" style={{ background: 'var(--mastery-mastered)' }} /> Mastered</div>
      </div>
    </div>
  );
}

export default App;
