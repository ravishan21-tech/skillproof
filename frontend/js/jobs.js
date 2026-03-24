// jobs.js — Job Browsing & Application Logic

if (redirectIfNotLoggedIn()) { /* stop */ }

const currentUser = getUser();
let allJobs = [];
let userApplications = [];

window.addEventListener('DOMContentLoaded', async () => {
  document.getElementById('sidebarName').textContent = currentUser.name;
  document.getElementById('sidebarEmail').textContent = currentUser.email;
  document.getElementById('userAvatar').textContent = currentUser.name[0].toUpperCase();

  if (currentUser.role === 'applicant') {
    try {
      const res = await API.getMyApplications();
      userApplications = res.applications || [];
    } catch (err) {
      console.error('Failed to load user applications:', err);
    }
  }

  await loadJobs();
});

function goToDashboard() {
  window.location.href = currentUser.role === 'recruiter' ? 'recruiter.html' : 'applicant.html';
}

async function loadJobs() {
  try {
    const res = await API.getJobs();
    allJobs = res.jobs || [];
    renderJobs(allJobs);
    refreshIcons();
  } catch (err) {
    showToast(err.message || 'Failed to load jobs', 'error');
  }
}

function renderJobs(jobs) {
  const container = document.getElementById('jobsList');
  if (jobs.length === 0) {
    container.innerHTML = '<div class="empty-state"><h3>No jobs found matching your criteria.</h3></div>';
    return;
  }

  container.innerHTML = jobs.map(job => {
    const skills = job.required_skills || [];
    const hasApplied = userApplications.some(app => app.job_id === job.id);
    const isExpired = job.deadline && new Date(job.deadline) < new Date();
    
    let badgeHtml = `<div class="badge badge-role" style="background:rgba(16,185,129,0.1);color:#10b981;border-color:rgba(16,185,129,0.2);">${job.job_type}</div>`;
    if (hasApplied) {
      badgeHtml = `<div class="badge badge-role" style="background:rgba(59,130,246,0.1);color:#3b82f6;border-color:rgba(59,130,246,0.2);"><i data-lucide="check-circle" style="width:12px;height:12px;vertical-align:middle;"></i> Applied</div>`;
    } else if (isExpired) {
      badgeHtml = `<div class="badge badge-role" style="background:rgba(239,68,68,0.1);color:#ef4444;border-color:rgba(239,68,68,0.2);"><i data-lucide="clock" style="width:12px;height:12px;vertical-align:middle;"></i> Expired</div>`;
    }

    return `
      <div class="job-listing-card ${hasApplied ? 'applied-opacity' : ''}" onclick="openJobModal(${job.id})">
        <div class="job-main-info">
          <div>
            <h4 style="font-size:1.1rem;margin-bottom:4px;">${job.title}</h4>
            <div style="font-size:.85rem;color:var(--accent-primary);font-weight:600;">${job.company_name}</div>
          </div>
          ${badgeHtml}
        </div>

        <div class="job-meta-pill">
          <i data-lucide="map-pin"></i> ${job.location || 'Remote'} · <i data-lucide="graduation-cap"></i> ${job.skill_level} · <i data-lucide="calendar"></i> Posted: ${formatDate(job.created_at)}
          ${job.deadline ? ` · <i data-lucide="clock" style="color:${isExpired ? 'var(--accent-red)' : 'var(--text-muted)'};"></i> Deadline: ${formatDate(job.deadline)}` : ''}
        </div>
        <div class="skill-tags">
          ${skills.slice(0, 4).map(s => `<span class="skill-tag">${s}</span>`).join('')}
          ${skills.length > 4 ? `<span class="skill-tag" style="background:none;border:none;">+${skills.length - 4}</span>` : ''}
        </div>

        <div class="divider" style="margin:var(--sp-2) 0;"></div>

        <div class="flex-between">
          <span style="font-size:.8rem;color:var(--text-muted);">Posted by ${job.company_name}</span>
          <button class="btn btn-primary btn-sm">View Details</button>
        </div>
      </div>
    `;
  }).join('');
}

function filterJobs() {
  const type = document.getElementById('typeFilter').value;
  let filtered = allJobs;
  if (type) filtered = allJobs.filter(j => j.job_type === type);
  renderJobs(filtered);
  refreshIcons();
}

function openJobModal(jobId) {
  const job = allJobs.find(j => j.id === jobId);
  if (!job) return;

  document.getElementById('modalJobTitle').textContent = job.title;
  const skills = job.required_skills || [];

  const isApplicant = currentUser.role === 'applicant';

  document.getElementById('modalJobContent').innerHTML = `
    <div style="display:flex;flex-direction:column;gap:var(--sp-5);">
      <div class="flex-between">
        <div>
          <h2 style="margin-bottom:4px;">${job.title}</h2>
          <div style="color:var(--accent-primary);font-weight:600;">${job.company_name}</div>
        </div>
        <div class="badge badge-role" style="font-size:1rem;padding:6px 16px;">${job.job_type}</div>
      </div>

      <div class="grid-2">
        <div class="stat-card" style="padding:var(--sp-4);display:flex;align-items:center;gap:10px;">
          <i data-lucide="map-pin" style="color:var(--accent-primary);"></i>
          <div>
            <div style="font-size:.75rem;color:var(--text-muted);text-transform:uppercase;">Location</div>
            <div style="font-weight:600;">${job.location || 'Remote'}</div>
          </div>
        </div>
        <div class="stat-card" style="padding:var(--sp-4);display:flex;align-items:center;gap:10px;">
          <i data-lucide="graduation-cap" style="color:var(--accent-primary);"></i>
          <div>
            <div style="font-size:.75rem;color:var(--text-muted);text-transform:uppercase;">Skill Level</div>
            <div style="font-weight:600;text-transform:capitalize;">${job.skill_level}</div>
          </div>
        </div>
      </div>

      <div>
        <div class="section-title">Required Skills</div>
        <div class="skill-tags">
          ${skills.map(s => `<span class="skill-tag">${s}</span>`).join('') || '<span style="color:var(--text-muted);">None specified</span>'}
        </div>
      </div>

      <div>
        <div class="section-title">Job Description</div>
        <div style="color:var(--text-secondary);white-space:pre-wrap;line-height:1.7;font-size:.95rem;">${job.description}</div>
      </div>

      <div class="divider"></div>

      <div class="flex-between">
        <div>
          <div style="font-size:.85rem;color:var(--text-muted);">Published: ${formatDate(job.created_at)}</div>
          ${job.deadline ? `<div style="font-size:.85rem;color:${isExpired ? 'var(--accent-red)' : 'var(--accent-green)'};font-weight:600;">Deadline: ${formatDate(job.deadline)} ${isExpired ? '(Passed)' : ''}</div>` : ''}
        </div>
        ${isApplicant ? 
          (hasApplied ? 
            `<button class="btn btn-secondary btn-lg" disabled><i data-lucide="check-circle" style="width:18px;height:18px;"></i> Already Applied</button>` :
            (isExpired ? 
              `<button class="btn btn-danger btn-lg" disabled><i data-lucide="clock" style="width:18px;height:18px;"></i> Deadline Passed</button>` :
              `<button id="applyBtn" class="btn btn-primary btn-lg" onclick="applyToJob(${job.id})">Apply with Skillproof</button>`
            )
          ) :
          `<span style="color:var(--text-muted);font-size:.85rem;">Login as Applicant to apply</span>`
        }
      </div>
    </div>
  `;

  document.getElementById('jobModal').classList.add('open');
  refreshIcons();
}

async function applyToJob(jobId) {
  setLoading('applyBtn', true, 'Analyzing match...');
  try {
    const res = await API.applyToJob(jobId);
    showToast(`✅ Applied! Your match score: ${res.matchResult.match_score}%`);
    if (currentUser.role === 'applicant') {
      const appRes = await API.getMyApplications();
      userApplications = appRes.applications || [];
    }
    renderJobs(allJobs);
    closeModal('jobModal');
    // If on applicant page, this would need refresh, but we are on jobs.html
  } catch (err) {
    showToast(err.message || 'Application failed', 'error');
  } finally {
    setLoading('applyBtn', false, 'Apply with Skillproof');
  }
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

function doLogout() {
  clearAuth();
  window.location.href = 'index.html';
}
