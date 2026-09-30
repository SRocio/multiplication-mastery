import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createClient } from '@supabase/supabase-js';
import './App.css';

const supabase = createClient(
  process.env.REACT_APP_SUPABASE_URL,
  process.env.REACT_APP_SUPABASE_ANON_KEY
);

const GRID_SIZE = 12;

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
  const [students, setStudents] = useState([]);
  const [currentStudent, setCurrentStudent] = useState(null);
  const [screen, setScreen] = useState('studentSelect');
  const [newName, setNewName] = useState('');
  const [loading, setLoading] = useState(true);
  const saveTimer = useRef(null);

  useEffect(() => {
    supabase.from('multiplication_mastery_students').select('*').order('created_at')
      .then(({ data }) => {
        setStudents(data || []);
        setLoading(false);
      });
  }, []);

  const student = currentStudent ? students.find(s => s.id === currentStudent) : null;
  const studentData = student ? { enabledFacts: student.enabled_facts || {}, progress: student.progress || {} } : null;

  const saveToSupabase = useCallback((id, updates) => {
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      supabase.from('multiplication_mastery_students').update(updates).eq('id', id).then(() => {});
    }, 500);
  }, []);

  const updateStudent = useCallback((fn) => {
    setStudents(prev => {
      const next = prev.map(s => {
        if (s.id !== currentStudent) return s;
        const data = { enabledFacts: { ...s.enabled_facts }, progress: { ...s.progress } };
        fn(data);
        const updated = { ...s, enabled_facts: data.enabledFacts, progress: data.progress };
        saveToSupabase(s.id, { enabled_facts: data.enabledFacts, progress: data.progress });
        return updated;
      });
      return next;
    });
  }, [currentStudent, saveToSupabase]);

  const addStudent = async (name) => {
    const { data } = await supabase.from('multiplication_mastery_students')
      .insert({ name, enabled_facts: {}, progress: {} })
      .select().single();
    if (data) {
      setStudents(prev => [...prev, data]);
      setCurrentStudent(data.id);
      setScreen('home');
    }
  };

  const deleteStudent = async (id, name) => {
    if (!window.confirm(`Remove ${name}? This can't be undone.`)) return;
    await supabase.from('multiplication_mastery_students').delete().eq('id', id);
    setStudents(prev => prev.filter(s => s.id !== id));
  };

  const goHome = () => setScreen('home');

  if (loading) {
    return <div className="app"><div className="student-select"><h1>Multiplication Mastery</h1><p className="subtitle">Loading...</p></div></div>;
  }

  if (screen === 'studentSelect') {
    return (
      <div className="app">
        <div className="student-select">
          <h1>Multiplication Mastery</h1>
          <p className="subtitle">Choose a learner to get started</p>
          <div className="student-list">
            {students.map(s => (
              <div key={s.id} className="student-chip-wrap">
                <button className="student-chip" onClick={() => { setCurrentStudent(s.id); setScreen('home'); }}>
                  {s.name}
                </button>
                <button className="student-delete" onClick={() => deleteStudent(s.id, s.name)} title="Remove learner">×</button>
              </div>
            ))}
          </div>
          <div className="new-student-form">
            <input
              placeholder="New name..."
              value={newName}
              onChange={e => setNewName(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && newName.trim()) { addStudent(newName.trim()); setNewName(''); } }}
            />
            <button className="btn btn-primary" onClick={() => {
              if (!newName.trim()) return;
              addStudent(newName.trim());
              setNewName('');
            }}>Add</button>
          </div>
        </div>
      </div>
    );
  }

  if (screen === 'home') {
    const items = [
      { icon: '🔢', label: 'Skip Counting', screen: 'skipCounting' },
      { icon: '⬜', label: 'Array Builder', screen: 'arrayViz' },
      { icon: '⚡', label: 'Quiz', screen: 'quiz' },
      { icon: '📊', label: 'Progress', screen: 'dashboard' },
    ];
    return (
      <div className="app">
        <div className="home-header">
          <button className="back-btn" onClick={() => { setCurrentStudent(null); setScreen('studentSelect'); }}>
            ← Switch learner
          </button>
          <h1>Hi, <span className="student-name">{student?.name}</span>!</h1>
        </div>
        <FactTogglesBar student={studentData} updateStudent={updateStudent} onExpand={() => setScreen('factToggles')} />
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
      {screen === 'factToggles' && <FactToggles student={studentData} updateStudent={updateStudent} />}
      {screen === 'skipCounting' && <SkipCounting />}
      {screen === 'arrayViz' && <ArrayVisualizer />}
      {screen === 'quiz' && <QuizMode student={studentData} updateStudent={updateStudent} />}
      {screen === 'dashboard' && <Dashboard student={studentData} />}
    </div>
  );
}

function FactTogglesBar({ student, updateStudent, onExpand }) {
  const enabledCount = Object.values(student.enabledFacts).filter(Boolean).length;
  const setPreset = (filter) => {
    updateStudent(s => {
      for (let a = 1; a <= GRID_SIZE; a++)
        for (let b = 1; b <= GRID_SIZE; b++)
          s.enabledFacts[factKey(a, b)] = filter(a, b);
    });
  };

  return (
    <div className="fact-toggles-bar">
      <div className="fact-bar-top">
        <span className="fact-bar-label">🎯 {enabledCount} facts enabled</span>
        <div className="fact-bar-actions">
          <button className="btn btn-sm btn-secondary" onClick={() => setPreset((a, b) => [0,1,2,5,10].includes(a) || [0,1,2,5,10].includes(b))}>Anchors</button>
          <button className="btn btn-sm btn-secondary" onClick={() => setPreset(() => true)}>All</button>
          <button className="btn btn-sm btn-secondary" onClick={() => setPreset(() => false)}>Clear</button>
          <button className="btn btn-sm btn-primary" onClick={onExpand}>Edit Grid</button>
        </div>
      </div>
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
  const [clicked, setClicked] = useState(new Set());
  const [wrongFlash, setWrongFlash] = useState(null);
  const [complete, setComplete] = useState(false);

  const maxVal = by * 12;
  const numbers = [];
  for (let i = 1; i <= maxVal; i++) numbers.push(i);
  const seq = [];
  for (let i = by; i <= maxVal; i += by) seq.push(i);

  const nextExpected = seq.find(n => !clicked.has(n)) || null;

  const handleClick = (n) => {
    if (complete || clicked.has(n)) return;
    if (n === nextExpected) {
      const next = new Set(clicked);
      next.add(n);
      setClicked(next);
      if (next.size === seq.length) setComplete(true);
    } else {
      setWrongFlash(n);
      setTimeout(() => setWrongFlash(null), 600);
    }
  };

  const reset = () => {
    setClicked(new Set());
    setComplete(false);
    setWrongFlash(null);
  };

  useEffect(() => { reset(); }, [by]);

  return (
    <div>
      <h2 className="screen-title">Skip Counting</h2>
      <p className="rw-subtitle">
        Count by {by}s — tap the next number in the sequence!
      </p>
      <div className="skip-counting-controls">
        <label style={{ fontWeight: 600 }}>Count by:</label>
        <select value={by} onChange={e => setBy(+e.target.value)}
          style={{ padding: '8px 12px', borderRadius: 'var(--radius-sm)', border: '2px solid var(--border)', fontWeight: 600, fontSize: '1rem', minHeight: 40 }}>
          {[2,3,4,5,6,7,8,9,10,11,12].map(n => <option key={n} value={n}>{n}s</option>)}
        </select>
        <button className="btn btn-sm btn-secondary" onClick={reset}>Reset</button>
      </div>
      {complete && (
        <div className="skip-complete">You got them all!</div>
      )}
      <div className="number-line">
        {numbers.map(n => {
          const isClicked = clicked.has(n);
          const isWrong = wrongFlash === n;
          let cls = 'number-dot';
          if (isClicked) cls += ' sc-correct';
          else if (isWrong) cls += ' sc-wrong';
          return (
            <button key={n} className={cls} onClick={() => handleClick(n)} disabled={isClicked}>
              {n}
            </button>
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
        <div className="array-col-area">
          <input type="range" min={1} max={12} value={cols}
            onChange={e => setCols(+e.target.value)}
            className="big-slider array-col-slider" />
          <div className="slider-bubble">{cols}</div>
        </div>
        <div className="array-body">
          <div className="array-row-area">
            <input type="range" min={1} max={12} value={rows}
              onChange={e => setRows(+e.target.value)}
              className="big-slider array-row-slider" />
            <div className="slider-bubble">{rows}</div>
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

const QUIZ_LENGTH = 8;

function quizMessage(correct, total) {
  if (correct === total) return { emoji: '🏆', text: 'Perfect score!' };
  if (correct >= total * 0.75) return { emoji: '🌟', text: 'Great work!' };
  if (correct >= total * 0.5) return { emoji: '💪', text: 'Nice effort!' };
  return { emoji: '🌱', text: 'Keep practicing!' };
}

function QuizMode({ student, updateStudent }) {
  const [phase, setPhase] = useState('setup');
  const [questions, setQuestions] = useState([]);
  const [qIdx, setQIdx] = useState(0);
  const [answer, setAnswer] = useState('');
  const [results, setResults] = useState([]);
  const [feedback, setFeedback] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const inputRef = useRef(null);
  const questionStart = useRef(0);
  const advanceTimer = useRef(null);

  useEffect(() => () => clearTimeout(advanceTimer.current), []);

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

    const count = QUIZ_LENGTH;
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
    setAnswer('');
    setFeedback(null);
    setPhase('playing');
    questionStart.current = Date.now();
    setElapsed(0);
    setTimeout(() => inputRef.current?.focus(), 100);
  }, [student]);

  // The timer counts up for the current question and pauses while feedback is showing
  useEffect(() => {
    if (phase !== 'playing' || feedback) return;
    const id = setInterval(() => setElapsed(Date.now() - questionStart.current), 100);
    return () => clearInterval(id);
  }, [phase, feedback, qIdx]);

  const submitAnswer = () => {
    if (feedback || answer === '' || !questions[qIdx]) return;
    const q = questions[qIdx];
    const correct = parseInt(answer) === q.a * q.b;
    const time = Date.now() - questionStart.current;
    setElapsed(time);

    const newResults = [...results, { a: q.a, b: q.b, correct, time, given: parseInt(answer) }];
    setResults(newResults);
    setFeedback(correct ? 'correct' : 'incorrect');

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

    advanceTimer.current = setTimeout(() => {
      setFeedback(null);
      if (qIdx + 1 >= questions.length) {
        setPhase('results');
      } else {
        setQIdx(qIdx + 1);
        setAnswer('');
        questionStart.current = Date.now();
        setElapsed(0);
        setTimeout(() => inputRef.current?.focus(), 50);
      }
    }, correct ? 800 : 1600);
  };

  if (phase === 'setup') {
    return (
      <div className="quiz-container">
        <div className="quiz-hero">
          <div className="quiz-hero-badge">⚡</div>
          <h2 className="quiz-hero-title">Quiz Time!</h2>
          <p className="quiz-hero-text">
            {QUIZ_LENGTH} quick questions mixing what you know with what you're learning
          </p>
          <div className="quiz-hero-pills">
            <span className="quiz-pill">🎯 {QUIZ_LENGTH} questions</span>
            <span className="quiz-pill">⏱️ Beat the clock</span>
            <span className="quiz-pill">🔥 Build streaks</span>
          </div>
          <button className="btn quiz-big-btn" onClick={startQuiz}>Start Quiz →</button>
        </div>
      </div>
    );
  }

  if (phase === 'results') {
    const correctCount = results.filter(r => r.correct).length;
    const avgTime = (results.reduce((s, r) => s + r.time, 0) / results.length / 1000).toFixed(1);
    const fastest = (Math.min(...results.map(r => r.time)) / 1000).toFixed(1);
    const pct = Math.round((correctCount / results.length) * 100);
    const msg = quizMessage(correctCount, results.length);
    return (
      <div className="quiz-container">
        <div className="quiz-results-hero">
          <div className="quiz-score-ring" style={{ '--pct': pct }}>
            <div className="quiz-score-inner">
              <span className="quiz-score-num">{correctCount}<span>/{results.length}</span></span>
              <span className="quiz-score-label">correct</span>
            </div>
          </div>
          <h2 className="quiz-results-title">{msg.emoji} {msg.text}</h2>
          <div className="quiz-stats">
            <div className="quiz-stat">
              <div className="value">{avgTime}s</div>
              <div className="label">Avg time</div>
            </div>
            <div className="quiz-stat">
              <div className="value">{fastest}s</div>
              <div className="label">Fastest</div>
            </div>
          </div>
        </div>
        <div className="quiz-result-list">
          {results.map((r, i) => (
            <div key={i} className={`quiz-result-row ${r.correct ? 'correct' : 'incorrect'}`}>
              <span className="quiz-result-icon">{r.correct ? '✓' : '✗'}</span>
              <span className="quiz-result-fact">{r.a} × {r.b} = <strong>{r.a * r.b}</strong></span>
              {!r.correct && <span className="quiz-result-given">you said {r.given}</span>}
              <span className="quiz-result-time">{(r.time / 1000).toFixed(1)}s</span>
            </div>
          ))}
        </div>
        <button className="btn quiz-big-btn" onClick={startQuiz}>Play Again ↻</button>
      </div>
    );
  }

  const q = questions[qIdx];
  return (
    <div className="quiz-container">
      <div className="quiz-topbar">
        <span className="quiz-count">Question {qIdx + 1} <span>of {questions.length}</span></span>
        <span className="quiz-timer-pill">⏱️ {(elapsed / 1000).toFixed(1)}s</span>
      </div>
      <div className="quiz-progress">
        {questions.map((_, i) => (
          <div key={i} className={`dot ${i < results.length ? (results[i].correct ? 'correct' : 'incorrect') : i === qIdx ? 'current' : ''}`} />
        ))}
      </div>
      <div key={qIdx} className={`quiz-card ${feedback || ''}`}>
        <div className="quiz-equation">
          <span className="quiz-num">{q.a}</span>
          <span className="quiz-op">×</span>
          <span className="quiz-num">{q.b}</span>
          <span className="quiz-op">=</span>
          <input
            ref={inputRef}
            className="quiz-input"
            type="number"
            inputMode="numeric"
            value={answer}
            onChange={e => setAnswer(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && submitAnswer()}
            readOnly={!!feedback}
            placeholder="?"
            autoFocus
          />
        </div>
        <div className={`quiz-feedback ${feedback || ''}`}>
          {feedback === 'correct' && 'Nice! 🎉'}
          {feedback === 'incorrect' && <>Not quite — it's <strong>{q.a * q.b}</strong></>}
        </div>
        <button className="btn quiz-big-btn" onClick={submitAnswer} disabled={!!feedback || answer === ''}>
          Check ✓
        </button>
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
