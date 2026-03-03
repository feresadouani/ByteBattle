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

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        try {
            const submitData = {
                ...formData,
                timeLimit: Number(formData.timeLimit) || 30,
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
        <div className="modal fade show" style={{ display: 'block', backgroundColor: 'rgba(0,0,0,0.7)' }}>
            <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
                <div className="modal-content" style={{ backgroundColor: '#1a1a2e', color: 'white' }}>
                    <div className="modal-header" style={{ borderBottom: '1px solid #4a4a6e' }}>
                        <h5 className="modal-title">Create New Challenge</h5>
                        <button type="button" className="close text-white" onClick={onClose} aria-label="Close">
                            <span>&times;</span>
                        </button>
                    </div>
                    <div className="modal-body">
                        {error && <div className="alert alert-danger">{error}</div>}
                        <form onSubmit={handleSubmit}>
                            <div className="form-group">
                                <label>Challenge Name *</label>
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
                                {loadingLanguages ? (
                                    <div className="text-muted">Loading languages...</div>
                                ) : (
                                    <select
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
                                <label>Challenge Aim *</label>
                                <input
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
                                <label>Problem Statement *</label>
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
                                <label>Starter Code</label>
                                <textarea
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
