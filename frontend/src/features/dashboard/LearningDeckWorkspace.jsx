import { useCallback, useEffect, useState } from 'react';
import api from '../../lib/api';

const noClassrooms = [];

function getError(error, fallback) {
  return error.response?.data?.message || fallback;
}

function materialLabel(material) {
  const source = material.classroom
    ? `${material.classroom.name} · ${material.uploadedBy.displayName || material.uploadedBy.name}`
    : 'Your private upload';
  const status = material.ingestionStatus === 'READY'
    ? 'Ready'
    : material.ingestionStatus === 'FAILED'
      ? 'Indexing failed'
      : 'Preparing';
  return `${material.title} (${source} · ${status})`;
}

function MaterialUploadForm({ classrooms = noClassrooms, teacher = false, onUploaded }) {
  const [classroomId, setClassroomId] = useState('');
  const [title, setTitle] = useState('');
  const [file, setFile] = useState(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!classrooms.some((classroom) => classroom.id === classroomId)) {
      setClassroomId(classrooms[0]?.id || '');
    }
  }, [classrooms, classroomId]);

  async function submit(event) {
    event.preventDefault();
    if (!file) {
      setError('Choose a PDF, TXT, or Markdown file.');
      return;
    }

    const formData = new FormData();
    formData.append('title', title.trim());
    if (teacher) formData.append('classroomId', classroomId);
    formData.append('file', file);

    const formElement = event.currentTarget;
    setWorking(true);
    setError('');
    setNotice('');
    try {
      await api.post('/v1/apex/materials', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
    } catch (requestError) {
      setError(getError(requestError, 'Could not upload this material.'));
      setWorking(false);
      return;
    }

    setTitle('');
    setFile(null);
    formElement.reset();
    setNotice(teacher ? 'Material uploaded for this classroom.' : 'Private material uploaded.');
    try {
      await onUploaded();
    } catch {
      setError('Material uploaded, but the list could not be refreshed. Reload the page to see it.');
    }
    setWorking(false);
  }

  return (
    <form className="workspace-form deck-upload-form" onSubmit={submit}>
      {teacher && (
        <label>
          Classroom
          <select onChange={(event) => setClassroomId(event.target.value)} required value={classroomId}>
            <option value="">Choose classroom</option>
            {classrooms.map((classroom) => (
              <option key={classroom.id} value={classroom.id}>{classroom.name}</option>
            ))}
          </select>
        </label>
      )}
      <label>
        Material title
        <input
          maxLength={160}
          onChange={(event) => setTitle(event.target.value)}
          required
          value={title}
        />
      </label>
      <label>
        PDF, TXT, or Markdown file
        <input
          accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
          onChange={(event) => setFile(event.target.files?.[0] || null)}
          required
          type="file"
        />
      </label>
      {teacher && !classrooms.length && (
        <p className="workspace-empty">Create a classroom before uploading teaching material.</p>
      )}
      <button
        className="workspace-button"
        disabled={working || (teacher && !classrooms.length)}
        type="submit"
      >
        {working ? 'Uploading…' : teacher ? 'Upload for classroom' : 'Upload private material'}
      </button>
      {error && <p className="workspace-error" role="alert">{error}</p>}
      {notice && <p className="workspace-notice" role="status">{notice}</p>}
    </form>
  );
}

export function TeacherLearningMaterialUpload({ classrooms }) {
  const [materials, setMaterials] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [error, setError] = useState('');
  const [deletingId, setDeletingId] = useState('');

  const reload = useCallback(async () => {
    const { data: response } = await api.get('/v1/apex/materials');
    setMaterials(response.data.materials);
    setNextCursor(response.data.nextCursor);
  }, []);
  const hasPendingMaterial = materials.some(({ ingestionStatus }) => (
    ingestionStatus === 'PENDING' || ingestionStatus === 'PROCESSING'
  ));

  useEffect(() => {
    reload().catch((requestError) => {
      setError(getError(requestError, 'Could not load uploaded materials.'));
    });
  }, [reload]);

  useEffect(() => {
    if (!hasPendingMaterial) return undefined;
    let active = true;
    let timer;
    async function refresh() {
      try {
        const { data: response } = await api.get('/v1/apex/materials');
        if (!active) return;
        setMaterials(response.data.materials);
        setNextCursor(response.data.nextCursor);
        timer = window.setTimeout(refresh, 2500);
      } catch {
        if (active) timer = window.setTimeout(refresh, 5000);
      }
    }
    timer = window.setTimeout(refresh, 1200);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [hasPendingMaterial]);

  async function deleteMaterial(material) {
    if (!window.confirm(`Delete "${material.title}"?`)) return;
    setDeletingId(material.id);
    setError('');
    try {
      await api.delete(`/v1/apex/materials/${material.id}`);
      await reload();
    } catch (requestError) {
      setError(getError(requestError, 'Could not delete this material.'));
    } finally {
      setDeletingId('');
    }
  }

  async function loadMore() {
    if (!nextCursor) return;
    setError('');
    try {
      const { data: response } = await api.get('/v1/apex/materials', {
        params: { cursor: nextCursor, limit: 20 }
      });
      setMaterials((current) => [...current, ...response.data.materials]);
      setNextCursor(response.data.nextCursor);
    } catch (requestError) {
      setError(getError(requestError, 'Could not load more materials.'));
    }
  }

  return (
    <section className="workspace-panel" aria-labelledby="teacher-deck-material-title">
      <div className="workspace-panel__heading">
        <div>
          <p className="workspace-eyebrow">APEX LEARNING DECKS</p>
          <h2 id="teacher-deck-material-title">Upload teaching material</h2>
        </div>
      </div>
      <p className="deck-privacy-note">
        Files are indexed in the background. Only relevant retrieved passages are sent to Gemini when a student requests a deck.
      </p>
      <MaterialUploadForm classrooms={classrooms} onUploaded={reload} teacher />
      {error && <p className="workspace-error" role="alert">{error}</p>}
      {materials.length > 0 && (
        <div className="deck-material-list">
          {materials.map((material) => (
            <article className="deck-material-row" key={material.id}>
              <div>
                <strong>{material.title}</strong>
                <span>{material.classroom?.name || 'Private'} · {material.originalFileName} · {material.ingestionStatus}</span>
              </div>
              <button
                className="workspace-text-button"
                disabled={deletingId === material.id}
                onClick={() => deleteMaterial(material)}
                type="button"
              >
                {deletingId === material.id ? 'Deleting…' : 'Delete'}
              </button>
            </article>
          ))}
        </div>
      )}
      {nextCursor && (
        <button className="workspace-button workspace-button--secondary" onClick={loadMore} type="button">
          Load more materials
        </button>
      )}
    </section>
  );
}

function DeckSlides({ deck }) {
  return (
    <section className="learning-deck-slides" aria-label="Learning deck slides">
      {deck.slides.map((slide, index) => (
        <article className="learning-deck-slide" key={`${slide.type}-${index}`}>
          <p className="workspace-eyebrow">SLIDE {String(index + 1).padStart(2, '0')}</p>
          <h3>{slide.title}</h3>
          {slide.type === 'practice_question' ? (
            <div className="learning-deck-practice">
              <p>{slide.question}</p>
              <details>
                <summary>Show answer and explanation</summary>
                <p><strong>Answer:</strong> {slide.answer}</p>
                <p>{slide.explanation}</p>
              </details>
            </div>
          ) : (
            <p className="learning-deck-slide__content">{slide.content}</p>
          )}
        </article>
      ))}
    </section>
  );
}

export default function LearningDeckWorkspace({ user }) {
  const [materials, setMaterials] = useState([]);
  const [materialCursor, setMaterialCursor] = useState(null);
  const [decks, setDecks] = useState([]);
  const [deckCursor, setDeckCursor] = useState(null);
  const [topics, setTopics] = useState([]);
  const [selectedMaterialId, setSelectedMaterialId] = useState('');
  const [activeDeck, setActiveDeck] = useState(null);
  const [pendingJob, setPendingJob] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [openingId, setOpeningId] = useState('');
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    const [materialsResponse, decksResponse, masteryResponse] = await Promise.all([
      api.get('/v1/apex/materials'),
      api.get('/v1/apex/student/decks'),
      api.get('/v1/apex/student/mastery')
    ]);
    const availableMaterials = materialsResponse.data.data.materials;
    setMaterials(availableMaterials);
    setMaterialCursor(materialsResponse.data.data.nextCursor);
    setDecks(decksResponse.data.data.decks);
    setDeckCursor(decksResponse.data.data.nextCursor);
    setTopics(masteryResponse.data.data.topics);
    setSelectedMaterialId((current) => (
      availableMaterials.some((material) => material.id === current)
        ? current
        : availableMaterials[0]?.id || ''
    ));
  }, []);
  const hasPendingMaterial = materials.some(({ ingestionStatus }) => (
    ingestionStatus === 'PENDING' || ingestionStatus === 'PROCESSING'
  ));

  useEffect(() => {
    if (!pendingJob?.id) return undefined;
    let cancelled = false;
    let timer;

    async function pollJob() {
      try {
        const { data: response } = await api.get(
          `/v1/apex/student/decks/jobs/${pendingJob.id}`
        );
        const job = response.data.job;
        if (cancelled) return;
        setPendingJob(job);
        if (job.status === 'COMPLETED' && job.deck) {
          setActiveDeck(job.deck);
          setDecks((current) => [
            job.deck,
            ...current.filter(({ id }) => id !== job.deck.id)
          ]);
          setPendingJob(null);
          setWorking(false);
          return;
        }
        if (job.status === 'FAILED') {
          setError('Deck generation failed. Please try again.');
          setPendingJob(null);
          setWorking(false);
          return;
        }
        timer = window.setTimeout(pollJob, 1500);
      } catch (requestError) {
        if (!cancelled) {
          setError(getError(requestError, 'Could not check deck generation status.'));
          setPendingJob(null);
          setWorking(false);
        }
      }
    }

    pollJob();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [pendingJob?.id]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    reload()
      .catch((requestError) => {
        if (active) setError(getError(requestError, 'Could not load learning decks.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [reload]);

  useEffect(() => {
    if (!hasPendingMaterial) return undefined;

    let active = true;
    let timer;
    async function refreshMaterialStatus() {
      try {
        const { data: response } = await api.get('/v1/apex/materials', {
          params: { limit: 20 }
        });
        if (!active) return;
        const updates = new Map(
          response.data.materials.map((material) => [material.id, material])
        );
        setMaterials((current) => current.map((material) => (
          updates.get(material.id) || material
        )));
        timer = window.setTimeout(refreshMaterialStatus, 2500);
      } catch {
        if (active) timer = window.setTimeout(refreshMaterialStatus, 5000);
      }
    }

    timer = window.setTimeout(refreshMaterialStatus, 1200);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [hasPendingMaterial]);

  const weakTopics = topics
    .filter((topic) => topic.masteryScore !== null && topic.masteryScore < 80)
    .sort((left, right) => left.masteryScore - right.masteryScore);
  const selectedMaterial = materials.find(({ id }) => id === selectedMaterialId);

  async function generateDeck() {
    setWorking(true);
    setError('');
    try {
      const { data: response } = await api.post('/v1/apex/student/decks/generate', {
        materialId: selectedMaterialId
      });
      const result = response.data;
      if (result.cached && result.deck) {
        setActiveDeck(result.deck);
        setDecks((current) => [
          result.deck,
          ...current.filter(({ id }) => id !== result.deck.id)
        ]);
        setWorking(false);
      } else {
        setPendingJob(result.job);
      }
    } catch (requestError) {
      setError(getError(requestError, 'Could not generate a learning deck.'));
      setWorking(false);
    }
  }

  async function loadMoreMaterials() {
    if (!materialCursor || loadingMore) return;
    setLoadingMore(true);
    setError('');
    try {
      const { data: response } = await api.get('/v1/apex/materials', {
        params: { cursor: materialCursor, limit: 20 }
      });
      setMaterials((current) => [...current, ...response.data.materials]);
      setMaterialCursor(response.data.nextCursor);
    } catch (requestError) {
      setError(getError(requestError, 'Could not load more materials.'));
    } finally {
      setLoadingMore(false);
    }
  }

  async function loadMoreDecks() {
    if (!deckCursor || loadingMore) return;
    setLoadingMore(true);
    setError('');
    try {
      const { data: response } = await api.get('/v1/apex/student/decks', {
        params: { cursor: deckCursor, limit: 20 }
      });
      setDecks((current) => [...current, ...response.data.decks]);
      setDeckCursor(response.data.nextCursor);
    } catch (requestError) {
      setError(getError(requestError, 'Could not load more saved decks.'));
    } finally {
      setLoadingMore(false);
    }
  }

  async function openDeck(deckId) {
    setOpeningId(deckId);
    setError('');
    try {
      const { data: response } = await api.get(`/v1/apex/student/decks/${deckId}`);
      setActiveDeck(response.data.deck);
    } catch (requestError) {
      setError(getError(requestError, 'Could not open this learning deck.'));
    } finally {
      setOpeningId('');
    }
  }

  async function deleteMaterial(material) {
    if (material.uploadedBy.id !== user.id) return;
    if (!window.confirm(`Delete "${material.title}"?`)) return;
    setError('');
    try {
      await api.delete(`/v1/apex/materials/${material.id}`);
      setMaterials((current) => current.filter(({ id }) => id !== material.id));
      setSelectedMaterialId((current) => current === material.id
        ? materials.find(({ id }) => id !== material.id)?.id || ''
        : current);
    } catch (requestError) {
      setError(getError(requestError, 'Could not delete this material.'));
    }
  }

  return (
    <section className="learning-deck-workspace" id="student-decks" aria-labelledby="learning-deck-title">
      <header className="student-quiz-library__heading">
        <div>
          <p className="workspace-eyebrow">APEX · EXPLAIN AND TEACH</p>
          <h1 id="learning-deck-title">Learning decks</h1>
          <p>Build a focused lesson from topics where you need more practice.</p>
        </div>
        <span className="student-quiz-library__count">{decks.length} SAVED</span>
      </header>

      {error && <p className="workspace-error" role="alert">{error}</p>}
      {loading ? (
        <p role="status">Loading your learning decks…</p>
      ) : (
        <>
          <section className="workspace-panel">
            <div className="workspace-panel__heading">
              <div>
                <p className="workspace-eyebrow">YOUR TOPICS</p>
                <h2>Topics to strengthen</h2>
              </div>
            </div>
            {weakTopics.length ? (
              <div className="deck-topic-list">
                {weakTopics.map((topic) => (
                  <article className="deck-topic-chip" key={topic.id}>
                    <span>{topic.subjectName} · {topic.name}</span>
                    <strong>{topic.masteryScore}%</strong>
                  </article>
                ))}
              </div>
            ) : (
              <p className="workspace-empty">
                No weak topics are established yet. You can still build a deck from your material; completing two attempts per topic will personalize future decks.
              </p>
            )}
          </section>

          <section className="workspace-panel">
            <div className="workspace-panel__heading">
              <div>
                <p className="workspace-eyebrow">SOURCE MATERIAL</p>
                <h2>Choose what to learn from</h2>
              </div>
            </div>
            <p className="deck-privacy-note">
              Upload a PDF (up to 5 MB) or TXT/Markdown file (up to 100 KB). Request a deck as soon as upload finishes; indexing continues in the background.
            </p>
            <MaterialUploadForm onUploaded={reload} />
            {materials.length > 0 && (
              <>
                <label className="deck-source-select">
                  Material
                  <select
                    onChange={(event) => setSelectedMaterialId(event.target.value)}
                    value={selectedMaterialId}
                  >
                    {materials.map((material) => (
                      <option key={material.id} value={material.id}>{materialLabel(material)}</option>
                    ))}
                  </select>
                </label>
                <div className="deck-material-list">
                  {materials.map((material) => (
                    <article className="deck-material-row" key={material.id}>
                      <div>
                        <strong>{material.title}</strong>
                        <span>{material.originalFileName} · {material.mimeType} · {material.ingestionStatus}</span>
                      </div>
                      {material.uploadedBy.id === user.id && (
                        <button
                          className="workspace-text-button"
                          onClick={() => deleteMaterial(material)}
                          type="button"
                        >
                          Delete
                        </button>
                      )}
                    </article>
                  ))}
                </div>
              </>
            )}
            {materialCursor && (
              <button
                className="workspace-button workspace-button--secondary"
                disabled={loadingMore}
                onClick={loadMoreMaterials}
                type="button"
              >
                {loadingMore ? 'Loading…' : 'Load more materials'}
              </button>
            )}
            <button
              className="workspace-button"
              disabled={working || !selectedMaterial}
              onClick={generateDeck}
              type="button"
            >
              {working
                ? `Building your deck${pendingJob ? ` (${pendingJob.progress}%)` : '…'}`
                : selectedMaterial && selectedMaterial.ingestionStatus !== 'READY'
                  ? 'Generate now while indexing'
                : weakTopics.length
                  ? 'Generate from my weak topics'
                  : 'Generate from this material'}
            </button>
            {pendingJob && <p role="status">Deck generation is running in the background.</p>}
          </section>

          {activeDeck && (
            <section className="workspace-panel">
              <header className="learning-deck-heading">
                <div>
                  <p className="workspace-eyebrow">GENERATED FROM {activeDeck.sourceMaterial?.title || 'SAVED MATERIAL'}</p>
                  <h2>{activeDeck.title}</h2>
                  <p>{activeDeck.topics.length
                    ? activeDeck.topics.map(({ name }) => name).join(' · ')
                    : 'Source-based lesson'}</p>
                </div>
                <button className="workspace-text-button" onClick={() => setActiveDeck(null)} type="button">
                  Close deck
                </button>
              </header>
              <DeckSlides deck={activeDeck} />
            </section>
          )}

          <section className="workspace-panel">
            <div className="workspace-panel__heading">
              <div>
                <p className="workspace-eyebrow">YOUR LIBRARY</p>
                <h2>Saved decks</h2>
              </div>
            </div>
            {decks.length ? (
              <div className="deck-material-list">
                {decks.map((deck) => (
                  <article className="deck-material-row" key={deck.id}>
                    <div>
                      <strong>{deck.title}</strong>
                      <span>
                        {deck.topics.length
                          ? deck.topics.map(({ name }) => name).join(' · ')
                          : 'Source-based lesson'}
                        {' · '}{new Date(deck.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <button
                      className="workspace-button workspace-button--secondary"
                      disabled={openingId === deck.id}
                      onClick={() => openDeck(deck.id)}
                      type="button"
                    >
                      {openingId === deck.id ? 'Opening…' : 'Open deck'}
                    </button>
                  </article>
                ))}
              </div>
            ) : (
              <p className="workspace-empty">Generated decks will be saved here so you can reopen them later.</p>
            )}
            {deckCursor && (
              <button
                className="workspace-button workspace-button--secondary"
                disabled={loadingMore}
                onClick={loadMoreDecks}
                type="button"
              >
                {loadingMore ? 'Loading…' : 'Load more decks'}
              </button>
            )}
          </section>
        </>
      )}
    </section>
  );
}
