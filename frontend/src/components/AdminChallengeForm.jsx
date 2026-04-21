import { useState, useEffect } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../config/api';

const API = API_BASE_URL;

export default function AdminChallengeForm({ onClose, onSuccess }) {
    const [formData, setFormData] = useState({
        name: '',
        difficulty: 'MEDIUM',
        timeLimit: 30,
        problemStatement: '',
        language: '',
        aim: '',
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
                if (data && data.length > 0) {
                    setFormData(prev => ({ ...prev, language: data[0].name }));
                }
            } catch (err) {
                console.error('Failed to load languages:', err);
                setError('Failed to load languages. Please refresh the page.');
            } finally {
                setLoadingLanguages(false);
            }
        };
        fetchLanguages();
    }, []);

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
        setFormData({ ...formData, testCases: newTestCases.length ? newTestCases : [{ input: '', expectedOutput: '' }] });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        try {
            const submitData = {
                ...formData,
                timeLimit: Number(formData.timeLimit) || 30,
                testCases: Array.isArray(formData.testCases) ? formData.testCases : [],
            };
            const { data } = await axios.post(`${API}/challenges`, submitData, {
                withCredentials: true,
            });
            onSuccess(data);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to create challenge');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="modal fade show" style={{ display: 'block', backgroundColor: 'rgba(0,0,0,0.7)' }} role="dialog" aria-modal="true" aria-labelledby="challenge-form-title">
            <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
                <div
                    className="modal-content dashboard-admin-modal"
                    style={{ backgroundColor: '#1a1a2e', color: '#fff' }}
                >
                    <div className="modal-header" style={{ borderBottom: '1px solid #4a4a6e' }}>
                        <h5 id="challenge-form-title" className="modal-title">Create New Challenge</h5>
                        <button type="button" className="close text-white" onClick={onClose} aria-label="Close dialog">
                            <span aria-hidden="true">&times;</span>
                        </button>
                    </div>
                    <div className="modal-body">
                        {error && <div className="alert alert-danger" role="alert" aria-live="assertive">{error}</div>}
                        <form onSubmit={handleSubmit}>
                            <div className="form-group">
                                <label htmlFor="challenge-name">Challenge Name *</label>
                                <input
                                    id="challenge-name"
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
                                        <label htmlFor="challenge-difficulty">Difficulty *</label>
                                        <select
                                            id="challenge-difficulty"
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
                                        <label htmlFor="challenge-timelimit">Time Limit (minutes) *</label>
                                        <input
                                            id="challenge-timelimit"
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
                                <label htmlFor="challenge-language">Programming Language *</label>
                                {loadingLanguages ? (
                                    <div className="text-muted" aria-busy="true">Loading languages...</div>
                                ) : (
                                    <select
                                        id="challenge-language"
                                        name="language"
                                        className="form-control"
                                        value={formData.language}
                                        onChange={handleChange}
                                        required
                                        style={{ backgroundColor: '#2a2a3e', color: 'white', border: '1px solid #4a4a6e' }}
                                    >
                                        <option value="">Select a language</option>
                                        {languages.map((lang) => (
                                            <option key={lang._id} value={lang.name}>
                                                {lang.displayName || lang.name}
                                                {lang.version ? ` (${lang.version})` : ''}
                                            </option>
                                        ))}
                                    </select>
                                )}
                            </div>

                            <div className="form-group">
                                <label htmlFor="challenge-aim">Challenge Aim *</label>
                                <input
                                    id="challenge-aim"
                                    type="text"
                                    name="aim"
                                    className="form-control"
                                    value={formData.aim}
                                    onChange={handleChange}
                                    required
                                    placeholder="e.g., Learn tables, Learn loops, Practice algorithms"
                                    style={{ backgroundColor: '#2a2a3e', color: 'white', border: '1px solid #4a4a6e' }}
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="challenge-problem">Problem Statement *</label>
                                <textarea
                                    id="challenge-problem"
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
                                <label htmlFor="challenge-starter-code">Starter Code</label>
                                <textarea
                                    id="challenge-starter-code"
                                    name="starterCode"
                                    className="form-control"
                                    rows="8"
                                    value={formData.starterCode}
                                    onChange={handleChange}
                                    placeholder="e.g., main{ ... } or function solution() { ... }"
                                    style={{
                                        backgroundColor: '#2a2a3e',
                                        color: 'white',
                                        border: '1px solid #4a4a6e',
                                        fontFamily: 'monospace',
                                        fontSize: '14px'
                                    }}
                                />
                            </div>

                            <div className="form-group">
                                <span className="d-block mb-2" id="challenge-testcases-heading">Test Cases</span>
                                {(formData.testCases ?? []).map((testCase, index) => (
                                    <div key={index} className="card mb-2" style={{ backgroundColor: '#2a2a3e', border: '1px solid #4a4a6e' }} role="group" aria-labelledby={`challenge-tc-label-${index}`}>
                                        <div className="card-body">
                                            <div className="d-flex justify-content-between align-items-center mb-2">
                                                <span id={`challenge-tc-label-${index}`} className="h6 mb-0">Test Case #{index + 1}</span>
                                                {(formData.testCases ?? []).length > 1 && (
                                                    <button
                                                        type="button"
                                                        className="btn btn-sm btn-danger"
                                                        onClick={() => removeTestCase(index)}
                                                        aria-label={`Remove test case ${index + 1}`}
                                                    >
                                                        Remove
                                                    </button>
                                                )}
                                            </div>
                                            <div className="form-group">
                                                <label className="small" htmlFor={`challenge-tc-input-${index}`}>Input</label>
                                                <input
                                                    id={`challenge-tc-input-${index}`}
                                                    type="text"
                                                    className="form-control form-control-sm"
                                                    value={testCase.input}
                                                    onChange={(e) => handleTestCaseChange(index, 'input', e.target.value)}
                                                    style={{ backgroundColor: '#1a1a2e', color: '#fff', border: '1px solid #4a4a6e' }}
                                                />
                                            </div>
                                            <div className="form-group mb-0">
                                                <label className="small" htmlFor={`challenge-tc-expected-${index}`}>Expected Output</label>
                                                <input
                                                    id={`challenge-tc-expected-${index}`}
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
                            {loading ? 'Creating...' : 'Create Challenge'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
