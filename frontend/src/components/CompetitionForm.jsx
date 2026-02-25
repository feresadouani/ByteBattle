import { useState } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../config/api';

const API = API_BASE_URL;

export default function CompetitionForm({ onClose, onSuccess }) {
    const [formData, setFormData] = useState({
        name: '',
        difficulty: 'MEDIUM',
        timeLimit: 30,
        problemStatement: '',
        language: 'javascript',
        testCases: [{ input: '', expectedOutput: '' }],
        maxParticipants: 2,
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleTestCaseChange = (index, field, value) => {
        const newTestCases = [...(formData.testCases ?? [])];
        newTestCases[index][field] = value;
        setFormData({ ...formData, testCases: newTestCases });
    };

    const addTestCase = () => {
        setFormData({
            ...formData,
            testCases: [...(formData.testCases ?? []), { input: '', expectedOutput: '' }],
        });
    };

    const removeTestCase = (index) => {
        const newTestCases = (formData.testCases ?? []).filter((_, i) => i !== index);
        setFormData({ ...formData, testCases: newTestCases });
    };

    const handleGenerateAI = async () => {
        setLoading(true);
        setError('');
        try {
            const { data } = await axios.get(`${API}/competitions/ai/generate`, {
                params: {
                    language: formData.language,
                    difficulty: formData.difficulty,
                },
                withCredentials: true,
            });
            setFormData({
                ...formData,
                name: data.name ?? '',
                problemStatement: data.problemStatement ?? '',
                testCases: Array.isArray(data.testCases) ? data.testCases : [],
            });
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to generate AI problem');
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e) => {

        e.preventDefault();
        setLoading(true);
        setError('');

        try {
            const submitData = {
                ...formData,
                timeLimit: Number(formData.timeLimit) || 30,
                aim: 'Quick Match',
                starterCode: '',
                testCases: [],
                maxParticipants: (formData.maxParticipants === 0 || formData.maxParticipants === '0') ? 0 : (Number(formData.maxParticipants) || 2),
            };
            const { data } = await axios.post(`${API}/competitions`, submitData, {
                withCredentials: true,
            });
            onSuccess(data);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to create competition');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="modal fade show" style={{ display: 'block', backgroundColor: 'rgba(0,0,0,0.7)' }}>
            <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
                <div className="modal-content" style={{ backgroundColor: '#1a1a2e', color: 'white' }}>
                    <div className="modal-header" style={{ borderBottom: '1px solid #4a4a6e' }}>
                        <h5 className="modal-title">Create New Competition</h5>
                        <button type="button" className="close text-white" onClick={onClose} aria-label="Close">
                            <span>&times;</span>
                        </button>
                    </div>
                    <div className="modal-body">
                        {error && <div className="alert alert-danger">{error}</div>}
                        <form onSubmit={handleSubmit}>
                            <div className="form-group">
                                <label>Competition Name *</label>
                                <input
                                    type="text"
                                    name="name"
                                    className="form-control"
                                    value={formData.name}
                                    onChange={handleChange}
                                    required
                                    style={{ backgroundColor: '#2a2a3e', color: 'white', border: '1px solid #4a4a6e' }}
                                />
                            </div>

                            <div className="row">
                                <div className="col-md-6">
                                    <div className="form-group">
                                        <label>Difficulty *</label>
                                        <select
                                            name="difficulty"
                                            className="form-control"
                                            value={formData.difficulty}
                                            onChange={handleChange}
                                            style={{ backgroundColor: '#2a2a3e', color: 'white', border: '1px solid #4a4a6e' }}
                                        >
                                            <option value="EASY">Easy</option>
                                            <option value="MEDIUM">Medium</option>
                                            <option value="HARD">Hard</option>
                                        </select>
                                    </div>
                                </div>
                                <div className="col-md-6">
                                    <div className="form-group">
                                        <label>Time Limit (minutes) *</label>
                                        <input
                                            type="number"
                                            name="timeLimit"
                                            className="form-control"
                                            value={formData.timeLimit}
                                            onChange={handleChange}
                                            min="5"
                                            max="180"
                                            required
                                            style={{ backgroundColor: '#2a2a3e', color: 'white', border: '1px solid #4a4a6e' }}
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="form-group">
                                <label>Programming Language *</label>
                                <select
                                    name="language"
                                    className="form-control"
                                    value={formData.language}
                                    onChange={handleChange}
                                    style={{ backgroundColor: '#2a2a3e', color: 'white', border: '1px solid #4a4a6e' }}
                                >
                                    <option value="javascript">JavaScript</option>
                                    <option value="python">Python</option>
                                    <option value="java">Java</option>
                                    <option value="cpp">C++</option>
                                </select>
                            </div>

                            <div className="form-group">
                                <label>Max Players</label>
                                <select
                                    name="maxParticipants"
                                    className="form-control"
                                    value={formData.maxParticipants}
                                    onChange={handleChange}
                                    style={{ backgroundColor: '#2a2a3e', color: 'white', border: '1px solid #4a4a6e' }}
                                >
                                    <option value={2}>2 (1v1)</option>
                                    <option value={4}>4</option>
                                    <option value={6}>6</option>
                                    <option value={8}>8</option>
                                    <option value={10}>10</option>
                                    <option value={0}>No limit</option>
                                </select>
                            </div>

                            <div className="form-group">
                                <div className="d-flex justify-content-between align-items-center mb-2">
                                    <label className="mb-0">Problem Statement *</label>
                                    <button
                                        type="button"
                                        className="btn btn-sm btn-info"
                                        onClick={handleGenerateAI}
                                        disabled={loading}
                                    >
                                        ✨ Generate with AI
                                    </button>
                                </div>
                                <textarea
                                    name="problemStatement"
                                    className="form-control"
                                    rows="4"
                                    value={formData.problemStatement}
                                    onChange={handleChange}
                                    required
                                    placeholder="Describe the coding challenge..."
                                    style={{ backgroundColor: '#2a2a3e', color: 'white', border: '1px solid #4a4a6e' }}
                                />
                            </div>


                            <div className="form-group">
                                <label>Test Cases *</label>
                                {(formData.testCases ?? []).map((testCase, index) => (
                                    <div key={index} className="card mb-2" style={{ backgroundColor: '#2a2a3e', border: '1px solid #4a4a6e' }}>
                                        <div className="card-body">
                                            <div className="d-flex justify-content-between align-items-center mb-2">
                                                <h6 className="mb-0">Test Case {index + 1}</h6>
                                                {(formData.testCases ?? []).length > 1 && (
                                                    <button
                                                        type="button"
                                                        className="btn btn-sm btn-danger"
                                                        onClick={() => removeTestCase(index)}
                                                    >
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
                                                    required
                                                    style={{ backgroundColor: '#1a1a2e', color: 'white', border: '1px solid #4a4a6e' }}
                                                />
                                            </div>
                                            <div className="form-group mb-0">
                                                <label className="small">Expected Output</label>
                                                <input
                                                    type="text"
                                                    className="form-control form-control-sm"
                                                    value={testCase.expectedOutput}
                                                    onChange={(e) => handleTestCaseChange(index, 'expectedOutput', e.target.value)}
                                                    required
                                                    style={{ backgroundColor: '#1a1a2e', color: 'white', border: '1px solid #4a4a6e' }}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                ))}
                                <button
                                    type="button"
                                    className="btn btn-sm btn-outline-light mt-2"
                                    onClick={addTestCase}
                                >
                                    + Add Test Case
                                </button>
                            </div>
                        </form>
                    </div>
                    <div className="modal-footer" style={{ borderTop: '1px solid #4a4a6e' }}>
                        <button type="button" className="btn btn-secondary" onClick={onClose} disabled={loading}>
                            Cancel
                        </button>
                        <button type="submit" className="btn btn_1" onClick={handleSubmit} disabled={loading}>
                            {loading ? 'Creating...' : 'Create Competition'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
