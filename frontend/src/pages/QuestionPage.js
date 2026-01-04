import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import "./QuestionPage.css";

const QuestionPage = () => {
  const { auctionId } = useParams();
  const [questions, setQuestions] = useState([]);
  const [newQuestion, setNewQuestion] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [submitError, setSubmitError] = useState(null);
  const navigate = useNavigate();
  const [showSuccessPopup, setShowSuccessPopup] = useState(false);

  // Fetch existing questions
  const fetchQuestions = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        navigate("/login");
        return;
      }

      const response = await fetch(
        `http://localhost:8080/auth/auction-items/getallquessans/${auctionId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to fetch questions: ${response.status}`);
      }

      // Attempt to parse JSON, handle empty response
      const text = await response.text();
      const data = text ? JSON.parse(text) : [];

      // If data is an empty array or null, set questions to empty array
      setQuestions(Array.isArray(data) ? data : []);
    } catch (err) {
      // Handle specific JSON parsing errors or other errors
      if (
        err.message.includes("Unexpected end of JSON input") ||
        err.message.includes("Failed to fetch questions")
      ) {
        setQuestions([]); // Treat as no questions
      } else {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (auctionId) {
      fetchQuestions();
    } else {
      setError("Invalid auction ID");
      setLoading(false);
    }
  }, [auctionId]);

  // Handle question submission
  const handleSubmitQuestion = async (e) => {
    e.preventDefault();
    setSubmitError(null);

    try {
      const token = localStorage.getItem("token");
      if (!token) {
        navigate("/login");
        return;
      }

      const response = await fetch(
        `http://localhost:8080/auth/auction-items/insertquestion/${auctionId}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            question: newQuestion,
          }),
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || "Failed to submit question");
      }

      setShowSuccessPopup(true);
      setTimeout(() => setShowSuccessPopup(false), 2000);

      // Refresh questions list
      await fetchQuestions();
      setNewQuestion("");
      setShowForm(false);
    } catch (err) {
      setSubmitError(err.message);
    }
  };

  return (
    <div className="question-page">
      <button onClick={() => navigate(-1)} className="back-button">
        ← Back to Auction
      </button>
      {showSuccessPopup && (
        <div className="success-popup">Question submitted successfully!</div>
      )}
      <h1>Questions & Answers</h1>

      <button
        className="ask-question-btn"
        onClick={() => setShowForm(!showForm)}
      >
        {showForm ? "Cancel" : "Ask Your Question"}
      </button>

      {showForm && (
        <form onSubmit={handleSubmitQuestion} className="question-form">
          <textarea
            value={newQuestion}
            onChange={(e) => setNewQuestion(e.target.value)}
            placeholder="Type your question here..."
            required
          />
          {submitError && <div className="error">{submitError}</div>}
          <button type="submit" className="submit-question-btn">
            Submit Question
          </button>
        </form>
      )}

      {loading ? (
        <div className="loading">Loading questions...</div>
      ) : error ? (
        <div className="error">Error: {error}</div>
      ) : questions.length === 0 ? (
        <p className="no-questions">
          There are no questions present for this product at this moment.
        </p>
      ) : (
        <div className="questions-list">
          {questions.map((q) => (
            <div key={q.question_id} className="question-item">
              <div className="question">
                <strong>Q:</strong> {q.question}
              </div>
              {q.answer && (
                <div className="answer">
                  <strong>A:</strong> {q.answer}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default QuestionPage;
