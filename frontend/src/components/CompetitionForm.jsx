import { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../config/api';
import './CompetitionForm.css';

const API = API_BASE_URL;

export default function CompetitionForm({ onClose, onSuccess }) {
    const dialogRef = useRef(null);
    const previousActiveRef = useRef(null);

    useEffect(() => {
        previousActiveRef.current = document.activeElement;
        const firstFocusable = dialogRef.current?.querySelector('input, select, textarea, button:not([disabled])');
        firstFocusable?.focus();
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') onClose();
            if (e.key !== 'Tab') return;
            const focusables = dialogRef.current?.querySelectorAll('input, select, textarea, button:not([disabled])') || [];
            const first = focusables[0];
            const last = focusables[focusables.length - 1];
            if (e.shiftKey) {
                if (document.activeElement === first) { e.preventDefault(); last?.focus(); }
            } else {
                if (document.activeElement === last) { e.preventDefault(); first?.focus(); }
            }
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('keydown', handleKeyDown);
            previousActiveRef.current?.focus();
        };
    }, [onClose]);
    const [formData, setFormData] = useState({
        name: '',
        difficulty: 'MEDIUM',
        timeLimit: 30,
        problemStatement: '',
        language: 'javascript',
        testCases: [{ input: '', expectedOutput: '' }],
        maxParticipants: 2,
    });
    const [languages, setLanguages] = useState([]);
    const [loadingLanguages, setLoadingLanguages] = useState(true);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        const fetchLanguages = async () => {
            try {
                const { data } = await axios.get(`${API}/languages/active`, { withCredentials: true });
                setLanguages(Array.isArray(data) ? data : []);
                if (data && data.length > 0) {
                    // Try to find javascript or default to first
                    const hasJS = data.find(l => l.name === 'javascript');
                    setFormData(prev => ({ ...prev, language: hasJS ? 'javascript' : data[0].name }));
                }
            } catch (err) {
                console.error('Failed to load languages:', err);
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
        setError('');

        const nameTrim = String(formData.name ?? '').trim();
        const problemTrim = String(formData.problemStatement ?? '').trim();
        const testCasesSanitized = (formData.testCases ?? [])
            .map((tc) => ({
                input: String(tc?.input ?? '').trim(),
                expectedOutput: String(tc?.expectedOutput ?? '').trim(),
            }))
            .filter((tc) => tc.input.length > 0 && tc.expectedOutput.length > 0);

        if (!nameTrim) {
            setError('Please enter a competition name.');
            return;
        }
        if (!problemTrim) {
            setError('Please enter a problem statement (or use “Generate with AI”).');
            return;
        }
        if (testCasesSanitized.length === 0) {
            setError('Add at least one test case with input and expected output.');
            return;
        }

        setLoading(true);

        try {
            const submitData = {
                ...formData,
                name: nameTrim,
                problemStatement: problemTrim,
                timeLimit: Number(formData.timeLimit) || 30,
                aim: 'Quick Match',
                starterCode: formData.starterCode ?? '',
                testCases: testCasesSanitized,
                maxParticipants:
                    formData.maxParticipants === 0 || formData.maxParticipants === '0'
                        ? 0
                        : Number(formData.maxParticipants) || 2,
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

    const formControlStyle = { backgroundColor: '#2a2a3e', color: '#fff', border: '1px solid #6c63ff' };

    return (
        <div
            className="modal fade show competition-form-overlay"
            style={{ display: 'block', backgroundColor: 'rgba(0,0,0,0.75)' }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="competition-form-title"
            aria-describedby="competition-form-desc"
        >
            <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
                <div ref={dialogRef} className="modal-content competition-form-modal" style={{ backgroundColor: '#1a1a2e', color: '#fff' }}>
                    <div className="modal-header" style={{ borderBottom: '1px solid #4a4a6e' }}>
                        <h2 id="competition-form-title" className="modal-title h5 mb-0">Create New Competition</h2>
                        <button
                            type="button"
                            className="close text-white competition-form-close"
                            onClick={onClose}
                            aria-label="Close dialog"
                        >
                            <span aria-hidden="true">&times;</span>
                        </button>
                    </div>
                    <div className="modal-body">
                        <p id="competition-form-desc" className="sr-only">
                            Fill in the competition details. You can generate a problem with AI or write your own.
                        </p>
                        {error && (
                            <div id="competition-form-error" className="alert alert-danger" role="alert" aria-live="assertive">
                                {error}
                            </div>
                        )}
                        <form id="competition-create-form" onSubmit={handleSubmit}>
                            <div className="form-group">
                                <label htmlFor="competition-name">Competition Name *</label>
                                <input
                                    id="competition-name"
                                    type="text"
                                    name="name"
                                    className="form-control"
                                    value={formData.name}
                                    onChange={handleChange}
                                    required
                                    style={formControlStyle}
                                    aria-required="true"
                                />
                            </div>

                            <div className="row">
                                <div className="col-md-6">
                                    <div className="form-group">
                                        <label htmlFor="competition-difficulty">Difficulty *</label>
                                        <select
                                            id="competition-difficulty"
                                            name="difficulty"
                                            className="form-control"
                                            value={formData.difficulty}
                                            onChange={handleChange}
                                            style={formControlStyle}
                                            aria-required="true"
                                        >
                                            <option value="EASY">Easy</option>
                                            <option value="MEDIUM">Medium</option>
                                            <option value="HARD">Hard</option>
                                        </select>
                                    </div>
                                </div>
                                <div className="col-md-6">
                                    <div className="form-group">
                                        <label htmlFor="competition-timelimit">Time Limit (minutes) *</label>
                                        <input
                                            id="competition-timelimit"
                                            type="number"
                                            name="timeLimit"
                                            className="form-control"
                                            value={formData.timeLimit}
                                            onChange={handleChange}
                                            min={5}
                                            max={180}
                                            required
                                            style={formControlStyle}
                                            aria-required="true"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="form-group">
                                <label htmlFor="competition-language">Programming Language *</label>
                                <select
                                    id="competition-language"
                                    name="language"
                                    className="form-control"
                                    value={formData.language}
                                    onChange={handleChange}
                                    style={formControlStyle}
                                    aria-required="true"
                                >
                                    {loadingLanguages ? (
                                        <option value="">Loading languages...</option>
                                    ) : languages.length > 0 ? (
                                        languages.map(lang => (
                                            <option key={lang._id} value={lang.name}>
                                                {lang.displayName || lang.name}
                                            </option>
                                        ))
                                    ) : (
                                        <>
                                            <option value="javascript">JavaScript</option>
                                            <option value="python">Python</option>
                                            <option value="java">Java</option>
                                            <option value="cpp">C++</option>
                                        </>
                                    )}
                                </select>
                            </div>

                            <div className="form-group">
                                <label htmlFor="competition-maxplayers">Max Players</label>
                                <select
                                    id="competition-maxplayers"
                                    name="maxParticipants"
                                    className="form-control"
                                    value={formData.maxParticipants}
                                    onChange={handleChange}
                                    style={formControlStyle}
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
                                    <label htmlFor="competition-problem" className="mb-0">Problem Statement *</label>
                                    <button
                                        type="button"
                                        className="btn btn-sm btn-info"
                                        onClick={handleGenerateAI}
                                        disabled={loading}
                                        aria-label="Generate problem statement with AI"
                                    >
                                        <span aria-hidden="true">✨</span> Generate with AI
                                    </button>
                                </div>
                                <textarea
                                    id="competition-problem"
                                    name="problemStatement"
                                    className="form-control"
                                    rows={4}
                                    value={formData.problemStatement}
                                    onChange={handleChange}
                                    required
                                    placeholder="Describe the coding challenge..."
                                    style={formControlStyle}
                                    aria-required="true"
                                />
                            </div>

                            <div className="form-group">
                                <span className="d-block mb-2">Test Cases *</span>
                                {(formData.testCases ?? []).map((testCase, index) => (
                                    <div key={index} className="card mb-2" style={{ backgroundColor: '#2a2a3e', border: '1px solid #4a4a6e' }}>
                                        <div className="card-body">
                                            <div className="d-flex justify-content-between align-items-center mb-2">
                                                <span className="fw-bold">Test Case {index + 1}</span>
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
                                                <label className="small" htmlFor={`tc-input-${index}`}>Input</label>
                                                <input
                                                    id={`tc-input-${index}`}
                                                    type="text"
                                                    className="form-control form-control-sm"
                                                    value={testCase.input}
                                                    onChange={(e) => handleTestCaseChange(index, 'input', e.target.value)}
                                                    required
                                                    style={{ backgroundColor: '#1a1a2e', color: '#fff', border: '1px solid #4a4a6e' }}
                                                />
                                            </div>
                                            <div className="form-group mb-0">
                                                <label className="small" htmlFor={`tc-expected-${index}`}>Expected Output</label>
                                                <input
                                                    id={`tc-expected-${index}`}
                                                    type="text"
                                                    className="form-control form-control-sm"
                                                    value={testCase.expectedOutput}
                                                    onChange={(e) => handleTestCaseChange(index, 'expectedOutput', e.target.value)}
                                                    required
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
                                    aria-label="Add another test case"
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
                        <button
                            type="submit"
                            form="competition-create-form"
                            className="btn btn_1"
                            disabled={loading}
                            aria-busy={loading}
                        >
                            {loading ? 'Creating...' : 'Create Competition'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
