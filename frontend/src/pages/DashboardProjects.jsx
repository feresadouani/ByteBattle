import { useEffect } from 'react';
import { Link } from 'react-router-dom';

const BACKOFFICE = '/backoffice';
const avatar = (name, i) => `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&size=40&background=random`;

export default function DashboardProjects() {
  useEffect(() => {
    const t = setTimeout(() => {
      if (window.runDashboardInit) window.runDashboardInit();
    }, 300);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="content-page">
      <div className="container-fluid">
        <div className="page-title-head d-flex align-items-center">
          <div className="flex-grow-1">
            <h4 className="page-main-title m-0">Projects</h4>
          </div>
          <div className="text-end">
            <ol className="breadcrumb m-0 py-0">
              <li className="breadcrumb-item"><a href="javascript:void(0);">League of Codes</a></li>
              <li className="breadcrumb-item"><a href="javascript:void(0);">Dashboard</a></li>
              <li className="breadcrumb-item active">Projects</li>
            </ol>
          </div>
        </div>

        <div className="row">
          <div className="col-xxl-9">
            <div className="card">
              <div className="card-body p-0">
                <div className="row row-cols-xxl-5 row-cols-md-3 row-cols-1 g-0 text-center align-items-center">
                  <div className="col border-end border-light border-dashed">
                    <div className="mt-3 mt-md-0 p-3">
                      <h5 className="text-muted fs-13 text-uppercase">Total Projects</h5>
                      <div className="d-flex align-items-center justify-content-center gap-2 my-3">
                        <div className="avatar-sm flex-shrink-0">
                          <span className="avatar-title bg-secondary-subtle text-secondary rounded-circle fs-22">
                            <i className="ti ti-briefcase" />
                          </span>
                        </div>
                        <h3 className="mb-0 fw-bold"><span data-target="6847">0</span></h3>
                      </div>
                      <p className="mb-0 text-muted">
                        <span className="text-danger me-2"><i className="ti ti-chevron-down" /> 9.19%</span>
                        <span className="text-nowrap">Since last month</span>
                      </p>
                    </div>
                  </div>
                  <div className="col border-end border-light border-dashed">
                    <div className="mt-3 mt-md-0 p-3">
                      <h5 className="text-muted fs-13 text-uppercase">Total Tasks</h5>
                      <div className="d-flex align-items-center justify-content-center gap-2 my-3">
                        <div className="avatar-sm flex-shrink-0">
                          <span className="avatar-title bg-primary-subtle text-primary rounded-circle fs-22">
                            <i className="ti ti-invoice" />
                          </span>
                        </div>
                        <h3 className="mb-0 fw-bold"><span data-target="9.6">0</span>k</h3>
                      </div>
                      <p className="mb-0 text-muted">
                        <span className="text-success me-2"><i className="ti ti-chevron-up" /> 26.87%</span>
                        <span className="text-nowrap">Since last month</span>
                      </p>
                    </div>
                  </div>
                  <div className="col border-end border-light border-dashed">
                    <div className="mt-3 mt-md-0 p-3">
                      <h5 className="text-muted fs-13 text-uppercase">Avg. Project Earnings</h5>
                      <div className="d-flex align-items-center justify-content-center gap-2 my-3">
                        <div className="avatar-sm flex-shrink-0">
                          <span className="avatar-title bg-warning-subtle text-warning rounded-circle fs-22">
                            <i className="ti ti-wallet" />
                          </span>
                        </div>
                        <h3 className="mb-0 fw-bold">$<span data-target="98.24">0</span>k</h3>
                      </div>
                      <p className="mb-0 text-muted">
                        <span className="text-success me-2"><i className="ti ti-chevron-up" /> 3.51%</span>
                        <span className="text-nowrap">Since last month</span>
                      </p>
                    </div>
                  </div>
                  <div className="col border-end border-light border-dashed">
                    <div className="mt-3 mt-md-0 p-3">
                      <h5 className="text-muted fs-13 text-uppercase">Productivity</h5>
                      <div className="d-flex align-items-center justify-content-center gap-2 my-3">
                        <div className="avatar-sm flex-shrink-0">
                          <span className="avatar-title bg-success-subtle text-success rounded-circle fs-22">
                            <i className="ti ti-trending-up" />
                          </span>
                        </div>
                        <h3 className="mb-0 fw-bold"><span data-target="87.84">0</span>%</h3>
                      </div>
                      <p className="mb-0 text-muted">
                        <span className="text-danger me-2"><i className="ti ti-chevron-down" /> 1.05%</span>
                        <span className="text-nowrap">Since last month</span>
                      </p>
                    </div>
                  </div>
                  <div className="col">
                    <div className="mt-3 mt-md-0 p-3">
                      <h5 className="text-muted fs-13 text-uppercase">Today&apos;s Hours</h5>
                      <div className="d-flex align-items-center justify-content-center gap-2 my-3">
                        <div className="avatar-sm flex-shrink-0">
                          <span className="avatar-title bg-info-subtle text-info rounded-circle fs-22">
                            <i className="ti ti-clock" />
                          </span>
                        </div>
                        <h3 className="mb-0 fw-bold"><span id="tracker-time">05:30:57</span></h3>
                      </div>
                      <button type="button" className="btn btn-sm btn-info time-tracker-btn fw-semibold w-100">Start Tracker</button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="row">
              <div className="col-xl-4">
                <div className="card card-h-100">
                  <div className="card-header justify-content-between">
                    <h4 className="card-title">Project Status Breakdown</h4>
                    <div className="dropdown ms-auto">
                      <a href="#!" className="btn btn-sm btn-default btn-icon" data-bs-toggle="dropdown">
                        <i className="ti ti-dots-vertical fs-lg" />
                      </a>
                      <ul className="dropdown-menu dropdown-menu-end">
                        <li><a className="dropdown-item" href="#!"><i className="ti ti-eye me-2" /> View All Status Details</a></li>
                        <li><a className="dropdown-item" href="#!"><i className="ti ti-download me-2" /> Export Breakdown</a></li>
                      </ul>
                    </div>
                  </div>
                  <div className="card-body pt-0">
                    <div id="project-status-chart" className="apex-charts" />
                    <div className="row mt-2">
                      <div className="col">
                        <div className="d-flex justify-content-between align-items-center p-1">
                          <div>
                            <i className="ti ti-circle-filled fs-12 align-middle me-1 text-secondary" />
                            <span className="align-middle fw-semibold">Completed</span>
                          </div>
                          <span className="fw-semibold text-muted float-end"><i className="ti ti-chevron-down text-danger" /> 965</span>
                        </div>
                        <div className="d-flex justify-content-between align-items-center p-1">
                          <div>
                            <i className="ti ti-circle-filled fs-12 align-middle me-1 text-warning" />
                            <span className="align-middle fw-semibold">In Progress</span>
                          </div>
                          <span className="fw-semibold text-muted float-end"><i className="ti ti-chevron-up text-success" /> 75</span>
                        </div>
                      </div>
                      <div className="col">
                        <div className="d-flex justify-content-between align-items-center p-1">
                          <div>
                            <i className="ti ti-circle-filled fs-12 align-middle me-1 text-secondary" />
                            <span className="align-middle fw-semibold">Yet to Start</span>
                          </div>
                          <span className="fw-semibold text-muted float-end"><i className="ti ti-chevron-up text-success" /> 102</span>
                        </div>
                        <div className="d-flex justify-content-between align-items-center p-1">
                          <div>
                            <i className="ti ti-circle-filled fs-12 align-middle me-1 text-danger" />
                            <span className="align-middle fw-semibold">Cancelled</span>
                          </div>
                          <span className="fw-semibold text-muted float-end"><i className="ti ti-chevron-down text-danger" /> 96</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="col-xl-8">
                <div className="card card-h-100">
                  <div className="card-header justify-content-between">
                    <h4 className="card-title">Projects Performance Overview</h4>
                    <div className="dropdown ms-auto">
                      <a href="#!" className="btn btn-sm btn-default btn-icon" data-bs-toggle="dropdown">
                        <i className="ti ti-dots-vertical fs-lg" />
                      </a>
                      <ul className="dropdown-menu dropdown-menu-end">
                        <li><a className="dropdown-item" href="#!"><i className="ti ti-chart-histogram me-2" /> View Detailed Report</a></li>
                        <li><a className="dropdown-item" href="#!"><i className="ti ti-download me-2" /> Export as CSV</a></li>
                      </ul>
                    </div>
                  </div>
                  <div className="card-body">
                    <div className="row text-center g-2">
                      <div className="col">
                        <div className="border bg-light-subtle border-dashed border-light p-2 rounded">
                          <h4><span data-target="7845">0</span></h4>
                          <p className="mb-0 text-muted">Number of Projects</p>
                        </div>
                      </div>
                      <div className="col">
                        <div className="border bg-light-subtle border-dashed border-light p-2 rounded">
                          <h4><span data-target="289">0</span></h4>
                          <p className="mb-0 text-muted">Active Projects</p>
                        </div>
                      </div>
                      <div className="col">
                        <div className="border bg-light-subtle border-dashed border-light p-2 rounded">
                          <h4>$<span data-target="982.5">0</span>k</h4>
                          <p className="mb-0 text-muted">Revenue</p>
                        </div>
                      </div>
                      <div className="col">
                        <div className="border bg-light-subtle border-dashed border-light p-2 rounded">
                          <h4>~<span data-target="12559">0</span>h</h4>
                          <p className="mb-0 text-muted">Working Hours</p>
                        </div>
                      </div>
                    </div>
                    <div dir="ltr">
                      <div id="dash-projects-overviews" className="apex-charts" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="col-xxl-3">
            <div className="card">
              <div className="card-body">
                <input
                  type="text"
                  className="form-control card-calendar-widget"
                  data-provider="flatpickr"
                  data-date-format="d M, Y"
                  data-default-date="today"
                  data-inline-date="true"
                  readOnly
                  placeholder="Select date"
                />
                <h4 className="card-title my-3">Today&apos;s Schedule: <a href="#!" className="float-end fs-sm">View All</a></h4>
                <ul className="list-unstyled mt-1 mb-0">
                  <li className="mb-3">
                    <div className="d-flex gap-2 align-items-center">
                      <div className="avatar-sm">
                        <span className="avatar-title bg-soft-primary rounded-circle fs-22 text-primary rounded">
                          <i className="ti ti-briefcase" />
                        </span>
                      </div>
                      <div>
                        <p className="text-muted mb-1 fs-13"><i className="ti ti-calendar" /> 08:00 AM - 09:30 AM</p>
                        <h5 className="m-0 fs-14">Project Kickoff Meeting</h5>
                      </div>
                      <div className="ms-auto">
                        <button type="button" className="btn btn-sm btn-default btn-icon"><i className="ti ti-x fs-md" /></button>
                      </div>
                    </div>
                  </li>
                  <li className="mb-3">
                    <div className="d-flex gap-2 align-items-center">
                      <div className="avatar-sm">
                        <span className="avatar-title bg-soft-info rounded-circle fs-22 text-info rounded">
                          <i className="ti ti-brand-figma" />
                        </span>
                      </div>
                      <div>
                        <p className="text-muted mb-1 fs-13"><i className="ti ti-calendar" /> 10:00 AM - 11:15 AM</p>
                        <h5 className="m-0 fs-14">UI/UX Review Session</h5>
                      </div>
                      <div className="ms-auto">
                        <button type="button" className="btn btn-sm btn-default btn-icon"><i className="ti ti-x fs-md" /></button>
                      </div>
                    </div>
                  </li>
                  <li className="mb-3">
                    <div className="d-flex gap-2 align-items-center">
                      <div className="avatar-sm">
                        <span className="avatar-title bg-soft-dark rounded-circle fs-22 text-dark rounded">
                          <i className="ti ti-bolt" />
                        </span>
                      </div>
                      <div>
                        <p className="text-muted mb-1 fs-13"><i className="ti ti-calendar" /> 01:00 PM - 02:30 PM</p>
                        <h5 className="m-0 fs-14">API Integration Work</h5>
                      </div>
                      <div className="ms-auto">
                        <button type="button" className="btn btn-sm btn-default btn-icon"><i className="ti ti-x fs-md" /></button>
                      </div>
                    </div>
                  </li>
                  <li>
                    <div className="d-flex gap-2 align-items-center">
                      <div className="avatar-sm">
                        <span className="avatar-title bg-soft-secondary rounded-circle fs-22 text-secondary rounded">
                          <i className="ti ti-users" />
                        </span>
                      </div>
                      <div>
                        <p className="text-muted mb-1 fs-13"><i className="ti ti-calendar" /> 04:00 PM - 05:30 PM</p>
                        <h5 className="m-0 fs-14">Team Collaboration Session</h5>
                      </div>
                      <div className="ms-auto">
                        <button type="button" className="btn btn-sm btn-default btn-icon"><i className="ti ti-x fs-md" /></button>
                      </div>
                    </div>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        <div className="row">
          <div className="col-xxl-6">
            <div data-table data-table-rows-per-page="5" className="card">
              <div className="card-header border-light justify-content-between">
                <h4 className="card-title">Ongoing Projects</h4>
                <div className="d-flex align-items-center gap-2">
                  <div className="app-search">
                    <input data-table-search type="text" className="form-control" placeholder="Search project..." />
                    <i className="ti ti-search app-search-icon text-muted" />
                  </div>
                  <select data-table-set-rows-per-page className="form-select form-control my-1 my-md-0" defaultValue={10}>
                    <option value="5">5 rows</option>
                    <option value="10">10 rows</option>
                    <option value="15">15 rows</option>
                    <option value="20">20 rows</option>
                    <option value="50">50 rows</option>
                  </select>
                </div>
              </div>
              <div className="bg-light bg-opacity-25 p-2 text-center border-bottom border-dashed">
                <p className="m-0"><b>31</b> Active projects out of <span className="fw-medium">958</span></p>
              </div>
              <div className="table-responsive">
                <table className="table table-custom table-nowrap table-centered table-hover w-100 mb-0">
                  <tbody>
                    {[
                      { company: 'Google', project: 'New Dashboard', deadline: '17 Aug, 26', budget: '$8,950', team: 'UI/UX Team', lead: 'Sean Kemper', status: 'Early Stage', statusClass: 'text-info' },
                      { company: 'Microsoft', project: 'Azure Migration', deadline: '05 Sep, 26', budget: '$12,500', team: 'Cloud Team', lead: 'Emily Carter', status: 'In Progress', statusClass: 'text-warning' },
                      { company: 'Amazon', project: 'E-Commerce Redesign', deadline: '29 Oct, 26', budget: '$18,200', team: 'Frontend Team', lead: 'Jacob Wilson', status: 'On Track', statusClass: 'text-success' },
                      { company: 'Spotify', project: 'Music Analytics Tool', deadline: '11 Nov, 26', budget: '$9,750', team: 'Analytics Team', lead: 'Laura Chen', status: 'Delayed', statusClass: 'text-danger' },
                      { company: 'Tesla', project: 'EV Monitoring System', deadline: '06 Dec, 26', budget: '$21,300', team: 'Tech Team', lead: 'Daniel Foster', status: 'On Schedule', statusClass: 'text-success' },
                      { company: 'Meta', project: 'Social Feed Optimization', deadline: '21 Jan, 26', budget: '$14,680', team: 'AI Team', lead: 'Chloe Martin', status: 'Planning', statusClass: 'text-info' },
                    ].map((row, i) => (
                      <tr key={i}>
                        <td>
                          <span className="text-muted fs-12">{row.company}</span>
                          <h5 className="fs-base mb-0"><a href="#!" className="text-body">{row.project}</a></h5>
                        </td>
                        <td>
                          <span className="text-muted fs-12">Deadline</span><br />
                          <h5 className="fs-base mb-0 fw-normal">{row.deadline}</h5>
                        </td>
                        <td>
                          <span className="text-muted fs-12">Budget</span>
                          <h5 className="fs-base mb-0 fw-normal">{row.budget}</h5>
                        </td>
                        <td>
                          <div className="d-flex align-items-center">
                            <img src={avatar(row.lead, i + 2)} alt="" className="avatar-sm rounded-circle me-2" />
                            <div>
                              <span className="text-muted fs-12">{row.team}</span>
                              <h5 className="fs-base mb-0 fw-normal">{row.lead}</h5>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="text-muted fs-12">Status</span>
                          <h5 className="fs-base mb-0 fw-normal"><i className={`ti ti-circle fs-12 ${row.statusClass}`} /> {row.status}</h5>
                        </td>
                        <td style={{ width: 30 }}>
                          <div className="dropdown">
                            <a href="#!" className="btn btn-sm btn-default btn-icon" data-bs-toggle="dropdown">
                              <i className="ti ti-dots-vertical fs-lg" />
                            </a>
                            <div className="dropdown-menu dropdown-menu-end">
                              <a href="#!" className="dropdown-item">View Project</a>
                              <a href="#!" className="dropdown-item">Edit Project</a>
                              <a href="#!" className="dropdown-item">Archive Project</a>
                            </div>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="card-footer border-0">
                <div className="d-flex justify-content-between align-items-center">
                  <div data-table-pagination-info="projects" />
                  <div data-table-pagination />
                </div>
              </div>
            </div>
          </div>

          <div className="col-xxl-6">
            <div data-table data-table-rows-per-page="5" className="card">
              <div className="card-header border-light justify-content-between">
                <h4 className="card-title">Tasks</h4>
                <div className="d-flex align-items-center gap-2">
                  <div className="app-search">
                    <input data-table-search type="text" className="form-control" placeholder="Search task..." />
                    <i className="ti ti-search app-search-icon text-muted" />
                  </div>
                  <select data-table-set-rows-per-page className="form-select form-control my-1 my-md-0" defaultValue={10}>
                    <option value="5">5 rows</option>
                    <option value="10">10 rows</option>
                    <option value="15">15 rows</option>
                    <option value="20">20 rows</option>
                    <option value="50">50 rows</option>
                  </select>
                </div>
              </div>
              <div className="bg-light bg-opacity-25 p-2 text-center border-bottom border-dashed">
                <p className="m-0"><b>107</b> Tasks completed out of <span className="fw-medium">195</span></p>
              </div>
              <div className="table-responsive">
                <table className="table table-custom table-nowrap table-centered table-hover w-100 mb-0">
                  <tbody>
                    {[
                      { due: 'Due in 2 days', task: 'Fix Homepage Layout Issues', date: '14 Sep, 26', assignee: 'Mia Turner', status: 'Pending', statusBadge: 'badge-soft-warning', time: '0h 00min' },
                      { due: 'Due in 7 days', task: 'Fix Login Authentication Bug', date: '21 Sep, 26', assignee: 'Henry Adams', status: 'Blocked', statusBadge: 'badge-soft-danger', time: '1h 05min' },
                      { due: 'Due today', task: 'Write Release Notes for v2.1', date: '14 Sep, 26', assignee: 'Chloe Martin', status: 'Reviewing', statusBadge: 'badge-soft-primary', time: '45min' },
                      { due: 'Due in 4 days', task: 'Design New Notification Icons', date: '18 Sep, 26', assignee: 'Victoria Mills', status: 'Completed', statusBadge: 'badge-soft-success', time: '2h 30min' },
                    ].map((row, i) => (
                      <tr key={i}>
                        <td>
                          <span className="text-muted fs-12">{row.due}</span>
                          <h5 className="fs-base mb-0"><a href="#!" className="text-body">{row.task}</a></h5>
                        </td>
                        <td>
                          <span className="text-muted fs-12">Due Date</span><br />
                          <h5 className="fs-base mb-0 fw-normal">{row.date}</h5>
                        </td>
                        <td>
                          <div className="d-flex align-items-center">
                            <img src={avatar(row.assignee, i + 5)} alt="" className="avatar-sm rounded-circle me-2" />
                            <div>
                              <span className="text-muted fs-12">Assigned To</span>
                              <h5 className="fs-base mb-0 fw-normal">{row.assignee}</h5>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="text-muted fs-12">Status</span>
                          <h5 className="fs-base mb-0 fw-normal"><span className={`badge ${row.statusBadge}`}>{row.status}</span></h5>
                        </td>
                        <td>
                          <span className="text-muted fs-12">Total time spent</span>
                          <h5 className="fs-base mb-0 fw-normal">{row.time}</h5>
                        </td>
                        <td style={{ width: 30 }}>
                          <div className="dropdown">
                            <a href="#!" className="btn btn-sm btn-default btn-icon" data-bs-toggle="dropdown">
                              <i className="ti ti-dots-vertical fs-lg" />
                            </a>
                            <div className="dropdown-menu dropdown-menu-end">
                              <a href="#!" className="dropdown-item">View Task</a>
                              <a href="#!" className="dropdown-item">Edit Task</a>
                              <a href="#!" className="dropdown-item">Mark as Completed</a>
                            </div>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="card-footer border-0">
                <div className="d-flex justify-content-between align-items-center">
                  <div data-table-pagination-info="tasks" />
                  <div data-table-pagination />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <footer className="footer">
        <div className="container-fluid">
          <div className="row">
            <div className="col-md-6 text-center text-md-start">
              © {new Date().getFullYear()} Dashboard · <span className="fw-semibold">Projects</span>
            </div>
            <div className="col-md-6">
              <div className="text-md-end d-none d-md-block">
                <Link to="/">Back to Home</Link>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
