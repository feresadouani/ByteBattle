import { useEffect, useState, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import './DashboardUsers.css';

import { API_BASE_URL } from '../config/api';
const API = API_BASE_URL;

export default function DashboardRanks() {
  const [ranks, setRanks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  const [showAddModal, setShowAddModal] = useState(false);
  const [editingRank, setEditingRank] = useState(null);
  const [rankForm, setRankForm] = useState({ name_rank: '', rank_order: '', rank_points: '' });
  const [submitError, setSubmitError] = useState(null);
  const [submitLoading, setSubmitLoading] = useState(false);

  const fetchRanks = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError(null);
    try {
      const { data } = await axios.get(`${API}/ranks`, { withCredentials: true });
      setRanks(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load ranks');
      setRanks([]);
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRanks(true);
  }, [fetchRanks]);

  useEffect(() => {
    if (loading) return;
    const t = setTimeout(() => {
      if (window.runDashboardInit) window.runDashboardInit();
    }, 150);
    return () => clearTimeout(t);
  }, [loading]);

  const filteredRanks = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return ranks;
    return ranks.filter((r) => (r.name_rank || '').toLowerCase().includes(q));
  }, [ranks, search]);

  const totalPages = Math.ceil(filteredRanks.length / rowsPerPage) || 1;
  const start = (currentPage - 1) * rowsPerPage;
  const paginatedRanks = filteredRanks.slice(start, start + rowsPerPage);

  const openAddModal = useCallback(() => {
    setShowAddModal(true);
    setRankForm({ name_rank: '', rank_order: '', rank_points: '' });
    setSubmitError(null);
  }, []);

  const openEditModal = useCallback((rank) => {
    setEditingRank(rank);
    setRankForm({ name_rank: rank.name_rank || '', rank_order: rank.rank_order || '', rank_points: rank.rank_points || '' });
    setSubmitError(null);
  }, []);

  const closeAddModal = useCallback(() => {
    setShowAddModal(false);
    setRankForm({ name_rank: '', rank_order: '', rank_points: '' });
    setSubmitError(null);
  }, []);

  const closeEditModal = useCallback(() => {
    setEditingRank(null);
    setRankForm({ name_rank: '', rank_order: '', rank_points: '' });
    setSubmitError(null);
  }, []);

  const handleAddRank = async (e) => {
    e.preventDefault();
    setSubmitLoading(true);
    setSubmitError(null);

    try {
      const payload = {
        ...rankForm,
        rank_order: Number(rankForm.rank_order),
        rank_points: Number(rankForm.rank_points),
      };
      await axios.post(`${API}/ranks`, payload, { withCredentials: true });
      setShowAddModal(false);
      setRankForm({ name_rank: '', rank_order: '', rank_points: '' });
      await fetchRanks(false);
    } catch (err) {
      setSubmitError(err.response?.data?.message || 'Failed to create rank');
    } finally {
      setSubmitLoading(false);
    }
  };

  const handleUpdateRank = async (e) => {
    e.preventDefault();
    if (!editingRank) return;
    setSubmitLoading(true);
    setSubmitError(null);

    try {
      const payload = {
        ...rankForm,
        rank_order: rankForm.rank_order ? Number(rankForm.rank_order) : undefined,
        rank_points: rankForm.rank_points ? Number(rankForm.rank_points) : undefined,
      };
      await axios.put(`${API}/ranks/${editingRank._id}`, payload, { withCredentials: true });
      setEditingRank(null);
      setRankForm({ name_rank: '', rank_order: '', rank_points: '' });
      await fetchRanks(false);
    } catch (err) {
      setSubmitError(err.response?.data?.message || 'Failed to update rank');
    } finally {
      setSubmitLoading(false);
    }
  };

  const handleDeleteRank = async (id) => {
    if (!window.confirm('Are you sure you want to delete this rank?')) return;

    try {
      await axios.delete(`${API}/ranks/${id}`, { withCredentials: true });
      await fetchRanks(false);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete rank');
    }
  };

  return (
    <div className="content-page" role="region" aria-label="Ranks management">
      <div className="container-fluid">
        <div className="page-title-head d-flex align-items-center">
          <div className="flex-grow-1">
            <h1 className="page-main-title m-0 fs-4">Ranks</h1>
          </div>
          <div className="text-end">
            <ol className="breadcrumb m-0 py-0">
              <li className="breadcrumb-item"><Link to="/">League of Codes</Link></li>
              <li className="breadcrumb-item"><Link to="/dashboard">Dashboard</Link></li>
              <li className="breadcrumb-item active">Ranks</li>
            </ol>
          </div>
        </div>

        <div className="row">
          <div className="col-12">
            <div className="row row-cols-xxl-2 row-cols-md-2 row-cols-1 g-3 mb-3">
              <div className="col">
                <div className="card">
                  <div className="card-body p-3">
                    <h5 className="text-muted fs-13 text-uppercase mb-2">Total Ranks</h5>
                    <div className="d-flex align-items-center gap-2">
                      <h3 className="m-0">{ranks.length}</h3>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {error && (
              <div className="alert alert-danger alert-dismissible fade show" role="alert">
                {error}
                <button type="button" className="btn-close" onClick={() => setError(null)} />
              </div>
            )}

            <div className="card">
              <div className="card-header d-flex justify-content-between align-items-center">
                <h5 className="m-0">Ranks List</h5>
                <button className="btn btn-primary btn-sm" onClick={openAddModal}>
                  <i className="ti ti-plus me-1" /> Add Rank
                </button>
              </div>
              <div className="card-body">
                <div className="mb-3">
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Search ranks..."
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setCurrentPage(1);
                    }}
                  />
                </div>

                {loading ? (
                  <div className="text-center py-5">
                    <div className="spinner-border text-primary" role="status">
                      <span className="visually-hidden">Loading...</span>
                    </div>
                  </div>
                ) : paginatedRanks.length === 0 ? (
                  <div className="text-center py-5 text-muted">
                    <p>No ranks found</p>
                  </div>
                ) : (
                  <>
                    <div className="table-responsive">
                      <table className="table table-hover table-centered table-nowrap mb-0">
                        <thead className="table-light">
                          <tr>
                            <th>Rank Name</th>
                            <th>Rank Order</th>
                            <th>Points</th>
                            <th>Created At</th>
                            <th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {paginatedRanks.map((rank) => (
                            <tr key={rank._id}>
                              <td>
                                <h6 className="m-0">{rank.name_rank}</h6>
                              </td>
                              <td>
                                <small className="text-muted">{rank.rank_order || 'N/A'}</small>
                              </td>
                              <td>
                                <small className="text-muted">{rank.rank_points || 'N/A'}</small>
                              </td>
                              <td>
                                <small className="text-muted">
                                  {rank.createdAt ? new Date(rank.createdAt).toLocaleDateString() : 'N/A'}
                                </small>
                              </td>
                              <td>
                                <div className="d-flex gap-2">
                                  <button
                                    className="btn btn-warning btn-sm"
                                    onClick={() => openEditModal(rank)}
                                    title="Edit"
                                  >
                                    <i className="ti ti-pencil" />
                                  </button>
                                  <button
                                    className="btn btn-danger btn-sm"
                                    onClick={() => handleDeleteRank(rank._id)}
                                    title="Delete"
                                  >
                                    <i className="ti ti-trash" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {totalPages > 1 && (
                      <div className="d-flex justify-content-between align-items-center mt-3">
                        <small className="text-muted">
                          Page {currentPage} of {totalPages}
                        </small>
                        <div>
                          <button
                            className="btn btn-sm btn-outline-secondary"
                            disabled={currentPage === 1}
                            onClick={() => setCurrentPage(currentPage - 1)}
                          >
                            Previous
                          </button>
                          <button
                            className="btn btn-sm btn-outline-secondary ms-2"
                            disabled={currentPage === totalPages}
                            onClick={() => setCurrentPage(currentPage + 1)}
                          >
                            Next
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Add Rank Modal */}
      <div
        className={`modal fade ${showAddModal ? 'show d-block' : ''}`}
        style={{ overflow: 'hidden' }}
        tabIndex={-1}
      >
        <div className="modal-dialog">
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title">Add New Rank</h5>
              <button
                type="button"
                className="btn-close"
                onClick={closeAddModal}
                disabled={submitLoading}
              />
            </div>
            <form onSubmit={handleAddRank}>
              <div className="modal-body">
                {submitError && (
                  <div className="alert alert-danger alert-dismissible fade show" role="alert">
                    {submitError}
                    <button
                      type="button"
                      className="btn-close"
                      onClick={() => setSubmitError(null)}
                    />
                  </div>
                )}
                <div className="mb-3">
                  <label htmlFor="rankName" className="form-label">
                    Rank Name
                  </label>
                  <input
                    type="text"
                    id="rankName"
                    className="form-control"
                    value={rankForm.name_rank}
                    onChange={(e) => setRankForm({ ...rankForm, name_rank: e.target.value })}
                    required
                    disabled={submitLoading}
                  />
                </div>
                <div className="mb-3">
                  <label htmlFor="rankOrder" className="form-label">
                    Rank Order
                  </label>
                  <input
                    type="number"
                    id="rankOrder"
                    className="form-control"
                    value={rankForm.rank_order}
                    onChange={(e) => setRankForm({ ...rankForm, rank_order: Number(e.target.value) })}
                    required
                    disabled={submitLoading}
                    min="0"
                  />
                </div>
                <div className="mb-3">
                  <label htmlFor="rankPoints" className="form-label">
                    Points
                  </label>
                  <input
                    type="number"
                    id="rankPoints"
                    className="form-control"
                    value={rankForm.rank_points}
                    onChange={(e) => setRankForm({ ...rankForm, rank_points: Number(e.target.value) })}
                    required
                    disabled={submitLoading}
                    min="0"
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={closeAddModal}
                  disabled={submitLoading}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitLoading}>
                  {submitLoading ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />
                      Creating...
                    </>
                  ) : (
                    'Create Rank'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
      {showAddModal && <div className="modal-backdrop fade show" />}

      {/* Edit Rank Modal */}
      <div
        className={`modal fade ${editingRank ? 'show d-block' : ''}`}
        style={{ overflow: 'hidden' }}
        tabIndex={-1}
      >
        <div className="modal-dialog">
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title">Edit Rank</h5>
              <button
                type="button"
                className="btn-close"
                onClick={closeEditModal}
                disabled={submitLoading}
              />
            </div>
            <form onSubmit={handleUpdateRank}>
              <div className="modal-body">
                {submitError && (
                  <div className="alert alert-danger alert-dismissible fade show" role="alert">
                    {submitError}
                    <button
                      type="button"
                      className="btn-close"
                      onClick={() => setSubmitError(null)}
                    />
                  </div>
                )}
                <div className="mb-3">
                  <label htmlFor="editRankName" className="form-label">
                    Rank Name
                  </label>
                  <input
                    type="text"
                    id="editRankName"
                    className="form-control"
                    value={rankForm.name_rank}
                    onChange={(e) => setRankForm({ ...rankForm, name_rank: e.target.value })}
                    required
                    disabled={submitLoading}
                  />
                </div>
                <div className="mb-3">
                  <label htmlFor="editRankOrder" className="form-label">
                    Rank Order
                  </label>
                  <input
                    type="number"
                    id="editRankOrder"
                    className="form-control"
                    value={rankForm.rank_order}
                    onChange={(e) => setRankForm({ ...rankForm, rank_order: Number(e.target.value) })}
                    required
                    disabled={submitLoading}
                    min="0"
                  />
                </div>
                <div className="mb-3">
                  <label htmlFor="editRankPoints" className="form-label">
                    Points
                  </label>
                  <input
                    type="number"
                    id="editRankPoints"
                    className="form-control"
                    value={rankForm.rank_points}
                    onChange={(e) => setRankForm({ ...rankForm, rank_points: Number(e.target.value) })}
                    disabled={submitLoading}
                    min="0"
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={closeEditModal}
                  disabled={submitLoading}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitLoading}>
                  {submitLoading ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />
                      Updating...
                    </>
                  ) : (
                    'Update Rank'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
      {editingRank && <div className="modal-backdrop fade show" />}
    </div>
  );
}
