import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../../components/customer/Navbar";
import Footer from "../../components/customer/Footer";
import { financialKnowledgeApi } from "../../api";
import { apiError } from "../../api/client";
import "../../styles/shop.css";
import "../../styles/financial-knowledge.css";

const LEVELS = [
  { value: "beginner", label: "Beginner" },
  { value: "developing", label: "Developing" },
  { value: "advanced", label: "Advanced" },
];

export default function Learn() {
  const [pillars, setPillars] = useState([]);
  const [topics, setTopics] = useState([]);
  const [problems, setProblems] = useState([]);
  const [selectedTopics, setSelectedTopics] = useState([]);
  const [level, setLevel] = useState("beginner");
  const [recommendations, setRecommendations] = useState([]);
  const [problemText, setProblemText] = useState("");
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      financialKnowledgeApi.pillars(),
      financialKnowledgeApi.topics(),
      financialKnowledgeApi.problems(),
    ]).then(([pillarData, topicData, problemData]) => {
      if (!active) return;
      setPillars(pillarData.pillars || []);
      setTopics(topicData.topics || []);
      setProblems(problemData.problems || []);
    }).catch((err) => {
      if (active) setError(apiError(err, "Could not load financial learning content."));
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const concepts = useMemo(() => {
    const selected = new Set(selectedTopics);
    return topics.filter((topic) => selected.has(topic.knowledgeId))
      .flatMap((topic) => topic.details?.concepts || [])
      .map((concept) => concept.concept_id).filter(Boolean);
  }, [selectedTopics, topics]);

  const toggleTopic = (id) => {
    setSelectedTopics((current) => current.includes(id) ? current.filter((x) => x !== id) : [...current, id]);
    setRecommendations([]);
    setNotice("");
  };

  const findRecommendations = async () => {
    if (!concepts.length) { setNotice("Choose at least one topic first."); return; }
    setWorking(true); setError(""); setNotice("");
    try {
      const result = await financialKnowledgeApi.recommend({ concepts, userLevel: level, limit: 8 });
      setRecommendations(result.recommendations || []);
      if (!(result.recommendations || []).length) setNotice("No books matched those topics. Try selecting another topic.");
    } catch (err) { setError(apiError(err, "Could not generate book recommendations.")); }
    finally { setWorking(false); }
  };

  const matchProblem = async (event) => {
    event.preventDefault();
    if (!problemText.trim()) return;
    setWorking(true); setError(""); setNotice(""); setMatches([]); setRecommendations([]);
    try {
      const result = await financialKnowledgeApi.matchProblem(problemText.trim());
      setMatches(result.matches || []);
      setNotice(result.message || "Problem matching completed.");
    } catch (err) { setError(apiError(err, "Could not match your financial problem.")); }
    finally { setWorking(false); }
  };

  const recommendForProblem = async (problem) => {
    const conceptsForProblem = problem.details?.trigger_tokens?.concept_ids?.length
      ? problem.details.trigger_tokens.concept_ids
      : topics
        .filter((topic) => (topic.details?.problem_ids || []).includes(problem.knowledgeId))
        .flatMap((topic) => (topic.details?.concepts || []).map((concept) => concept.concept_id))
        .filter(Boolean);
    const direct = problem.details?.recommended_books || [];
    if (conceptsForProblem.length) {
      setSelectedTopics(topics.filter((topic) => (topic.details?.problem_ids || []).includes(problem.knowledgeId)).map((topic) => topic.knowledgeId));
      setWorking(true); setError("");
      try {
        const result = await financialKnowledgeApi.recommend({ concepts: [...new Set(conceptsForProblem)], userLevel: level, limit: 8 });
        setRecommendations(result.recommendations || []);
        setNotice(`Book suggestions for: ${problem.catalogue.title}`);
      } catch (err) { setError(apiError(err)); }
      finally { setWorking(false); }
    } else if (direct.length) {
      setNotice("This problem has preselected book suggestions. Use the topic list to explore related books.");
    }
  };

  return (
    <div className="page-shop financial-learning-page">
      <Navbar />
      <section className="learn-hero financial-hero">
        <div className="container">
          <span className="financial-eyebrow">FINLIT LEARNING CENTRE</span>
          <h1>Build confidence with money</h1>
          <p>Explore financial topics, describe a money challenge, and discover books that can help you learn. This content is for general education, not personal financial advice.</p>
          <div className="financial-hero-stats">
            <span><strong>{pillars.length || 4}</strong> learning pillars</span>
            <span><strong>{topics.length || 13}</strong> financial topics</span>
            <span><strong>1,000</strong> catalogue books</span>
          </div>
        </div>
      </section>

      <section className="shop-section financial-section">
        <div className="container">
          {error && <div className="alert alert-warning" role="alert">{error}</div>}
          {loading ? <div className="financial-loading">Loading financial knowledge catalogue…</div> : (
            <>
              <div className="financial-section-heading">
                <div><span className="financial-eyebrow">START WITH THE BASICS</span><h2>Financial learning pillars</h2></div>
                <p>Four broad areas help organize important money concepts.</p>
              </div>
              <div className="financial-pillar-grid">
                {pillars.map((pillar) => (
                  <article className="financial-pillar-card" key={pillar.knowledgeId}>
                    <span className="financial-card-number">{pillar.id}</span>
                    <h3>{pillar.catalogue.title}</h3>
                    <p>{pillar.catalogue.description || pillar.details.definition}</p>
                    <span className="financial-level">{pillar.catalogue.learning?.level || "Foundational"}</span>
                  </article>
                ))}
              </div>

              <div className="financial-section-heading financial-topics-heading">
                <div><span className="financial-eyebrow">CHOOSE WHAT TO LEARN</span><h2>Explore financial topics</h2></div>
                <p>Select one or more topics to receive book suggestions.</p>
              </div>
              <div className="financial-topic-grid">
                {topics.map((topic) => (
                  <button type="button" key={topic.knowledgeId}
                    className={`financial-topic-chip ${selectedTopics.includes(topic.knowledgeId) ? "selected" : ""}`}
                    onClick={() => toggleTopic(topic.knowledgeId)} aria-pressed={selectedTopics.includes(topic.knowledgeId)}>
                    <span>{topic.catalogue.title}</span><small>{topic.catalogue.title_ne || topic.catalogue.learning?.level}</small>
                  </button>
                ))}
              </div>
              <div className="financial-recommend-panel">
                <div className="financial-recommend-copy"><h3>Find books for your learning level</h3><p>Recommendations use the topics you select and the learning level you choose.</p></div>
                <div className="financial-recommend-controls">
                  <label htmlFor="financial-level">Your learning level</label>
                  <select id="financial-level" className="form-select" value={level} onChange={(e) => setLevel(e.target.value)}>
                    {LEVELS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                  </select>
                  <button type="button" className="btn btn-primary" onClick={findRecommendations} disabled={working || !selectedTopics.length}>
                    {working ? "Please wait…" : "Recommend books"}
                  </button>
                </div>
              </div>

              <section className="financial-problem-box">
                <div className="financial-section-heading"><div><span className="financial-eyebrow">NOT SURE WHERE TO START?</span><h2>Describe a financial challenge</h2></div></div>
                <form onSubmit={matchProblem} className="financial-problem-form">
                  <label htmlFor="financial-problem">Write your question in English or Nepali</label>
                  <textarea id="financial-problem" className="form-control" rows="3" maxLength="1000" value={problemText} onChange={(e) => setProblemText(e.target.value)} placeholder="Example: I cannot save money every month. / म हरेक महिना पैसा बचत गर्न सक्दिनँ।" />
                  <button className="btn btn-dark" type="submit" disabled={working || !problemText.trim()}>{working ? "Checking…" : "Find related topics"}</button>
                </form>
                {matches.length > 0 && <div className="financial-match-list"><h3>Related financial problems</h3>{matches.map((match) => (
                  <article key={match.knowledgeId} className="financial-match-item"><div><strong>{match.catalogue.title}</strong>{match.catalogue.title_ne && <span>{match.catalogue.title_ne}</span>}<small>{match.catalogue.description}</small></div><button type="button" className="btn btn-outline-primary btn-sm" onClick={() => recommendForProblem(match)}>Find books</button></article>
                ))}</div>}
              </section>

              {(notice || problems.length > 0) && <p className="financial-notice" role="status">{notice}</p>}
              {recommendations.length > 0 && <section className="financial-results"><div className="financial-section-heading"><div><span className="financial-eyebrow">MATCHED TO YOUR TOPICS</span><h2>Recommended books</h2></div></div>
                <div className="financial-book-grid">{recommendations.map((item) => {
                  const book = item.details || {};
                  const image = book.media?.thumbnail;
                  const author = book.authors?.map((a) => a.name).filter(Boolean).join(", ");
                  return <article className="financial-book-card" key={item.knowledgeId}>
                    {image ? <img src={image} alt={`Cover of ${book.title}`} loading="lazy" /> : <div className="financial-book-placeholder">FinLit</div>}
                    <div className="financial-book-info"><span className="financial-level">{book.knowledge?.reading_level || item.catalogue.learning?.level || "All levels"}</span><h3>{book.title}</h3><p>{author || "Author not listed"}</p><small>{book.description}</small><div className="financial-book-meta"><span>{book.specifications?.pages ? `${book.specifications.pages} pages` : "Book"}</span><span>{book.publication?.firstPublishYear || "Year not listed"}</span></div><Link className="btn btn-outline-primary btn-sm" to={`/books?search=${encodeURIComponent(book.title || "")}`}>Check bookstore</Link></div>
                  </article>;
                })}</div>
              </section>}
            </>
          )}
        </div>
      </section>
      <Footer />
    </div>
  );
}
