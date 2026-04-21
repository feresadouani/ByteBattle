import { useEffect, useState } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../config/api';

const API = API_BASE_URL;

export default function AdminSoloStageForm({ onClose, onSuccess }) {
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    difficulty: 'EASY',
    language: '',
    timeLimit: 30,
    orderIndex: 0,
    problemStatement: '',
    starterCode: '',
    testCases: [{ input: '', expectedOutput: '' }],
  });

  const [languages, setLanguages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingLanguages, setLoadingLanguages] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchLanguages = async () => {
      try {
        const { data } = await axios.get(`${API}/languages/active`, { withCredentials: true });
        setLanguages(Array.isArray(data) ? data : []);
        if (Array.isArray(data) && data.length > 0) {
          setFormData((prev) => ({ ...prev, language: data[0].name }));
        }
      } catch (err) {
        console.error('Failed to load languages', err);
        setError('Failed to load languages. Please refresh.');
      } finally {
        setLoadingLanguages(false);
      }
    };
    fetchLanguages();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === 'orderIndex' ? Number(value) : value,
    }));
  };

  const handleTestCaseChange = (index, field, value) => {
    const newTestCases = [...(formData.testCases ?? [])];
    newTestCases[index][field] = value;
    setFormData({ ...formData, testCases: newTestCases });
  };

  const addTestCase = () => {
    setFormData((prev) => ({
      ...prev,
      testCases: [...(prev.testCases ?? []), { input: '', expectedOutput: '' }],
    }));
  };

  const removeTestCase = (index) => {
    const newTestCases = (formData.testCases ?? []).filter((_, i) => i !== index);
    setFormData({
      ...formData,
      testCases: newTestCases.length ? newTestCases : [{ input: '', expectedOutput: '' }],
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const submitData = {
        ...formData,
        timeLimit: Number(formData.timeLimit) || 30,
        orderIndex: Number(formData.orderIndex) ?? 0,
        testCases: Array.isArray(formData.testCases) ? formData.testCases : [],
      };

      const { data } = await axios.post(`${API}/solo/stages`, submitData, {
        withCredentials: true,
      });
      onSuccess(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create solo stage');
    } finally {
      setLoading(false);
    }
  };

  const formControlStyle = { backgroundColor: '#2a2a3e', color: '#fff', border: '1px solid #6c63ff' };

  return (
    <div className="modal fade show" style={{ display: 'block', backgroundColor: 'rgba(0,0,0,0.7)' }} role="dialog" aria-modal="true" aria-labelledby="solo-stage-form-title">
      <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
        <div
          className="modal-content dashboard-admin-modal"
          style={{ backgroundColor: '#1a1a2e', color: '#fff' }}
        >
          <div className="modal-header" style={{ borderBottom: '1px solid #4a4a6e' }}>
            <h5 id="solo-stage-form-title" className="modal-title">Create Solo Stage</h5>
            <button type="button" className="close text-white" onClick={onClose} aria-label="Close dialog">
              <span aria-hidden="true">&times;</span>
            </button>
          </div>

          <div className="modal-body">
            {error && <div className="alert alert-danger" role="alert" aria-live="assertive">{error}</div>}
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label htmlFor="stage-title">Title *</label>
                <input
                  id="stage-title"
                  type="text"
                  name="title"
                  className="form-control"
                  value={formData.title}
                  onChange={handleChange}
                  required
                  style={formControlStyle}
                />
              </div>

              <div className="form-group">
                <label htmlFor="stage-description">Description *</label>
                <textarea
                  id="stage-description"
                  name="description"
                  className="form-control"
                  rows="2"
                  value={formData.description}
                  onChange={handleChange}
                  required
                  style={{ ...formControlStyle, resize: 'vertical' }}
                />
              </div>

              <div className="row">
                <div className="col-md-3">
                  <div className="form-group">
                    <label htmlFor="stage-difficulty">Difficulty *</label>
                    <select
                      id="stage-difficulty"
                      name="difficulty"
                      className="form-control"
                      value={formData.difficulty}
                      onChange={handleChange}
                      required
                      style={formControlStyle}
                    >
                      <option value="EASY">Easy</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HARD">Hard</option>
                    </select>
                  </div>
                </div>
                <div className="col-md-3">
                  <div className="form-group">
                    <label htmlFor="stage-timelimit">Time limit (min) *</label>
                    <input
                      id="stage-timelimit"
                      type="number"
                      name="timeLimit"
                      className="form-control"
                      value={formData.timeLimit}
                      onChange={handleChange}
                      min={1}
                      max={180}
                      required
                      style={formControlStyle}
                    />
                  </div>
                </div>
                <div className="col-md-3">
                  <div className="form-group">
                    <label htmlFor="stage-orderindex">Order index *</label>
                    <input
                      id="stage-orderindex"
                      type="number"
                      name="orderIndex"
                      className="form-control"
                      value={formData.orderIndex}
                      onChange={handleChange}
                      min={0}
                      required
                      style={formControlStyle}
                    />
                  </div>
                </div>
                <div className="col-md-3">
                  <div className="form-group">
                    <label htmlFor="stage-language">Language *</label>
                    {loadingLanguages ? (
                      <div className="text-muted" aria-busy="true">Loading languages...</div>
                    ) : (
                      <select
                        id="stage-language"
                        name="language"
                        className="form-control"
                        value={formData.language}
                        onChange={handleChange}
                        required
                        style={formControlStyle}
                      >
                        {languages.map((lang) => (
                          <option key={lang._id} value={lang.name}>
                            {lang.displayName || lang.name}
                            {lang.version ? ` (${lang.version})` : ''}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="stage-problem-statement">Problem Statement *</label>
                <textarea
                  id="stage-problem-statement"
                  name="problemStatement"
                  className="form-control"
                  rows="4"
                  value={formData.problemStatement}
                  onChange={handleChange}
                  required
                  placeholder="Describe what the user must implement."
                  style={{ backgroundColor: '#2a2a3e', color: 'white', border: '1px solid #4a4a6e' }}
                />
              </div>

              <div className="form-group">
                <label htmlFor="stage-starter-code">Starter Code (optional)</label>
                <textarea
                  id="stage-starter-code"
                  name="starterCode"
                  className="form-control"
                  rows="6"
                  value={formData.starterCode}
                  onChange={handleChange}
                  placeholder="e.g., export function solution() { ... }"
                  style={{
                    backgroundColor: '#2a2a3e',
                    color: 'white',
                    border: '1px solid #4a4a6e',
                    fontFamily: 'monospace',
                    fontSize: '14px',
                  }}
                />
              </div>

              <div className="form-group">
                <span className="d-block mb-2" id="test-cases-heading">Test Cases *</span>
                {(formData.testCases ?? []).map((testCase, index) => (
                  <div key={index} className="card mb-2" style={{ backgroundColor: '#2a2a3e', border: '1px solid #4a4a6e' }} role="group" aria-labelledby={`test-case-label-${index}`}>
                    <div className="card-body">
                      <div className="d-flex justify-content-between align-items-center mb-2">
                        <span id={`test-case-label-${index}`} className="h6 mb-0">Test Case #{index + 1}</span>
                        {(formData.testCases ?? []).length > 1 && (
                          <button type="button" className="btn btn-sm btn-danger" onClick={() => removeTestCase(index)}>
                            Remove
                          </button>
                        )}
                      </div>
                      <div className="form-group">
                        <label className="small">Input</label>
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          value={testCase.input}
                          onChange={(e) => handleTestCaseChange(index, 'input', e.target.value)}
                          style={{ backgroundColor: '#1a1a2e', color: '#fff', border: '1px solid #4a4a6e' }}
                        />
                      </div>
                      <div className="form-group mb-0">
                        <label className="small">Expected Output</label>
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          value={testCase.expectedOutput}
                          onChange={(e) => handleTestCaseChange(index, 'expectedOutput', e.target.value)}
                          style={{ backgroundColor: '#1a1a2e', color: '#fff', border: '1px solid #4a4a6e' }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
                <button type="button" className="btn btn-sm btn-outline-light mt-2" onClick={addTestCase}>
                  + Add Test Case
                </button>
              </div>

              <div className="modal-footer" style={{ borderTop: '1px solid #4a4a6e' }}>
                <button type="button" className="btn btn-secondary" onClick={onClose} disabled={loading}>
                  Cancel
                </button>
                <button type="submit" className="btn btn_1" disabled={loading} aria-busy={loading}>
                  {loading ? 'Creating...' : 'Create Stage'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

