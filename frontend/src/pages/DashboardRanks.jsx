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
  const [reorderSaving, setReorderSaving] = useState(false);
  const [draggingId, setDraggingId] = useState(null);
  const [dropTargetId, setDropTargetId] = useState(null);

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

  const orderedRanks = useMemo(() => {
    const q = search.toLowerCase().trim();
    const list = !q
      ? ranks
      : ranks.filter((r) => (r.name_rank || '').toLowerCase().includes(q));
    return [...list].sort((a, b) => {
      const ao = Number(a.rank_order) || 0;
      const bo = Number(b.rank_order) || 0;
      if (ao !== bo) return ao - bo;
      return String(a.name_rank || '').localeCompare(String(b.name_rank || ''));
    });
  }, [ranks, search]);

  const canReorder = !search.trim();

  const nextRankOrderPreview = useMemo(() => {
    if (!ranks.length) return 1;
    return Math.max(...ranks.map((r) => Number(r.rank_order) || 0)) + 1;
  }, [ranks]);

  const totalPages = canReorder ? 1 : Math.ceil(orderedRanks.length / rowsPerPage) || 1;
  const start = (currentPage - 1) * rowsPerPage;
  const paginatedRanks = canReorder
    ? orderedRanks
    : orderedRanks.slice(start, start + rowsPerPage);

  const rankRowId = (r) => String(r._id ?? r.id);

  const handleReorderRanks = useCallback(
    async (draggedId, targetId) => {
      if (search.trim()) return;
      const fromStr = String(draggedId);
      const toStr = String(targetId);
      if (fromStr === toStr) return;

      const list = [...orderedRanks];
      const from = list.findIndex((r) => rankRowId(r) === fromStr);
      const to = list.findIndex((r) => rankRowId(r) === toStr);
      if (from < 0 || to < 0) return;

      const next = [...list];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);

      const orderedIds = next.map((r) => rankRowId(r));
      const unchanged =
        orderedIds.length === list.length &&
        orderedIds.every((id, i) => id === rankRowId(list[i]));
      if (unchanged) return;

      setReorderSaving(true);
      setError(null);
      try {
        await axios.post(`${API}/ranks/reorder`, { orderedIds }, { withCredentials: true });
        await fetchRanks(false);
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to reorder ranks');
        await fetchRanks(false);
      } finally {
        setReorderSaving(false);
      }
    },
    [orderedRanks, search, fetchRanks],
  );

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
      const points = Number(rankForm.rank_points);
      const payload = {
        name_rank: String(rankForm.name_rank ?? '').trim(),
        rank_order: nextRankOrderPreview,
        rank_points: points,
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
      const roRaw = rankForm.rank_order;
      const rpRaw = rankForm.rank_points;
      const payload = {
        name_rank: String(rankForm.name_rank ?? '').trim(),
        rank_order: roRaw !== '' && roRaw != null ? Number(roRaw) : undefined,
        rank_points: rpRaw !== '' && rpRaw != null ? Number(rpRaw) : undefined,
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
                  <small className="text-muted d-block mt-1">
                    {canReorder
                      ? 'Drag the grip icon to change rank order. Order is saved automatically.'
                      : 'Clear the search box to reorder ranks by dragging.'}
                  </small>
                </div>

                {reorderSaving && (
                  <div className="alert alert-info py-2 mb-3" role="status">
                    Updating rank order…
                  </div>
                )}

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
                            {canReorder ? (
                              <th className="dashboard-ranks-col-drag" scope="col" aria-label="Reorder" />
                            ) : null}
                            <th>Rank Name</th>
                            <th>Rank Order</th>
                            <th>Points</th>
                            <th>Created At</th>
                            <th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {paginatedRanks.map((rank) => {
                            const rid = rankRowId(rank);
                            const rowDragActive = canReorder && !reorderSaving;
                            return (
                            <tr
                              key={rid}
                              className={[
                                draggingId === rid ? 'dashboard-ranks-row--dragging' : '',
                                dropTargetId === rid ? 'dashboard-ranks-row--droptarget' : '',
                              ]
                                .filter(Boolean)
                                .join(' ')}
                              draggable={rowDragActive}
                              onDragStart={(e) => {
                                if (!rowDragActive) return;
                                setDraggingId(rid);
                                e.dataTransfer.setData('text/plain', rid);
                                e.dataTransfer.effectAllowed = 'move';
                              }}
                              onDragEnd={() => {
                                setDraggingId(null);
                                setDropTargetId(null);
                              }}
                              onDragOver={(e) => {
                                if (!rowDragActive) return;
                                e.preventDefault();
                                e.dataTransfer.dropEffect = 'move';
                                if (draggingId && draggingId !== rid) setDropTargetId(rid);
                              }}
                              onDragLeave={(e) => {
                                if (e.currentTarget.contains(e.relatedTarget)) return;
                                setDropTargetId((cur) => (cur === rid ? null : cur));
                              }}
                              onDrop={(e) => {
                                if (!rowDragActive) return;
                                e.preventDefault();
                                const fromId = e.dataTransfer.getData('text/plain');
                                setDropTargetId(null);
                                setDraggingId(null);
                                if (fromId) handleReorderRanks(fromId, rid);
                              }}
                            >
                              {canReorder ? (
                                <td className="dashboard-ranks-col-drag text-muted">
                                  <span className="dashboard-ranks-drag-handle" title="Drag to reorder">
                                    <i className="ti ti-grip-vertical" aria-hidden />
                                  </span>
                                </td>
                              ) : null}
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
                                    type="button"
                                    className="btn btn-warning btn-sm"
                                    draggable={false}
                                    onClick={() => openEditModal(rank)}
                                    title="Edit"
                                  >
                                    <i className="ti ti-pencil" />
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-danger btn-sm"
                                    draggable={false}
                                    onClick={() => handleDeleteRank(rank._id)}
                                    title="Delete"
                                  >
                                    <i className="ti ti-trash" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                            );
                          })}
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
                <p className="text-muted small mb-3">
                  Rank order is set automatically (next: <strong>{nextRankOrderPreview}</strong>).
                </p>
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
