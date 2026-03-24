// recruiter.js — Recruiter Dashboard Logic

if (redirectIfNotLoggedIn('recruiter')) { /* stop */ }

const currentUser = getUser();
let myJobs = [];
let requiredSkills = [];

// ─── Initialize ───────────────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', async () => {
  document.getElementById('sidebarName').textContent = currentUser.name;
  document.getElementById('sidebarEmail').textContent = currentUser.email;
  document.getElementById('userAvatar').textContent = currentUser.name[0].toUpperCase();

  setupSkillChipInput();
  setupPostJobForm();
  await loadMyJobs();
});

// ─── Section Navigation ───────────────────────────────────────────────────────
function showSection(id) {
  document.querySelectorAll('.section-page').forEach(s => s.style.display = 'none');
  document.getElementById('section-' + id).style.display = 'block';
  document.querySelectorAll('.nav-item').forEach(btn => btn.classList.remove('active'));
  const idx = { overview: 0, post: 1, jobs: 2 };
  const navBtns = document.querySelectorAll('.nav-item');
  if (idx[id] !== undefined) navBtns[idx[id]].classList.add('active');
}

// ─── Skill Chip Input ─────────────────────────────────────────────────────────
function setupSkillChipInput() {
  const input = document.getElementById('skillTagInput');
  if (!input) return;

  const addSkill = () => {
    const val = input.value.trim();
    if (!val) return;
    val.split(',').map(s => s.trim()).filter(Boolean).forEach(s => {
      if (!requiredSkills.includes(s)) {
        requiredSkills.push(s);
      }
    });
    renderSkillChips();
    input.value = '';
  };

  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); addSkill(); }
  });
  input.addEventListener('blur', addSkill);
  refreshIcons();
}

function renderSkillChips() {
  const area = document.getElementById('skillChipArea');
  const input = document.getElementById('skillTagInput');
  const chips = area.querySelectorAll('.skill-chip');
  chips.forEach(c => c.remove());

  requiredSkills.forEach((skill, i) => {
    const chip = document.createElement('span');
    chip.className = 'skill-chip';
    chip.innerHTML = `${skill} <button onclick="removeSkill(${i})" type="button"><i data-lucide="x" style="width:12px;height:12px;"></i></button>`;
    area.insertBefore(chip, input);
  });
  refreshIcons();
}

function removeSkill(i) {
  requiredSkills.splice(i, 1);
  renderSkillChips();
}

// ─── Post Job Form ────────────────────────────────────────────────────────────
function setupPostJobForm() {
  const form = document.getElementById('postJobForm');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    setLoading('postJobBtn', true, 'Posting...');
    try {
      await API.createJob({
        title: document.getElementById('jobTitle').value.trim(),
        description: document.getElementById('jobDesc').value.trim(),
        skill_level: document.getElementById('jobSkillLevel').value,
        job_type: document.getElementById('jobType').value,
        experience_level: document.getElementById('jobExp').value.trim(),
        location: document.getElementById('jobLocation').value.trim(),
        required_skills: requiredSkills,
        deadline: document.getElementById('jobDeadline').value
      });
      showToast('✅ Job posted successfully!');

      form.reset();
      requiredSkills = [];
      renderSkillChips();
      await loadMyJobs();
      showSection('jobs');
    } catch (err) {
      showToast(err.message || 'Failed to post job', 'error');
    } finally {
      setLoading('postJobBtn', false, '🚀 Post Job');
    }
  });
}

// ─── Load My Jobs ─────────────────────────────────────────────────────────────
async function loadMyJobs() {
  try {
    const res = await API.getMyJobs();
    myJobs = res.jobs || [];

    document.getElementById('statJobs').textContent = myJobs.length;
    const totalApplicants = myJobs.reduce((s, j) => s + (j.application_count || 0), 0);
    document.getElementById('statApplicants').textContent = totalApplicants;

    renderJobsList();
    renderOverviewJobs();
    refreshIcons();
  } catch (err) {
    console.error('Load jobs error:', err);
  }
}

function renderJobsList() {
  const container = document.getElementById('myJobsList');
  if (myJobs.length === 0) {
    container.innerHTML = `<div class="empty-state"><div class="empty-state-icon"><i data-lucide="briefcase"></i></div><h3>No jobs posted yet</h3><button class="btn btn-primary" style="margin-top:var(--sp-4);" onclick="showSection('post')">Post Your First Job</button></div>`;
    return;
  }
  container.innerHTML = myJobs.map(job => renderJobCard(job)).join('');
}

function renderOverviewJobs() {
  const container = document.getElementById('overviewJobs');
  const recent = myJobs.slice(0, 3);
  if (recent.length === 0) {
    container.innerHTML = `<div class="empty-state"><div class="empty-state-icon"><i data-lucide="briefcase"></i></div><h3>No jobs posted yet</h3><button class="btn btn-primary" style="margin-top:var(--sp-4);" onclick="showSection('post')">Post a Job</button></div>`;
    return;
  }
  container.innerHTML = recent.map(job => renderJobCard(job)).join('');
}

function renderJobCard(job) {
  const skills = job.required_skills || [];
  const count = job.application_count || 0;
  const typeColors = { 'full-time': '#10b981', 'remote': '#3b82f6', 'contract': '#f59e0b', 'part-time': '#8b5cf6' };
  const tc = typeColors[job.job_type] || 'var(--text-muted)';

  return `<div class="card" style="margin-bottom:var(--sp-4);">
    <div class="flex-between" style="margin-bottom:var(--sp-3);">
      <div>
        <h4>${job.title}</h4>
        <div style="font-size:.82rem;color:${tc};margin-top:2px;">● ${job.job_type} · ${job.skill_level}</div>
        ${job.deadline ? `<div style="font-size:.75rem;color:var(--text-muted);margin-top:4px;display:flex;align-items:center;gap:4px;"><i data-lucide="calendar" style="width:12px;height:12px;"></i> Deadline: ${formatDate(job.deadline)}</div>` : ''}
      </div>
      <div style="text-align:right;">
        <div style="font-size:1.6rem;font-weight:800;color:var(--accent-primary);">${count}</div>
        <div style="font-size:.72rem;color:var(--text-muted);">Applicants</div>
      </div>
    </div>
    ${skills.length ? `<div class="skill-tags" style="margin-bottom:var(--sp-3);">${skills.slice(0,5).map(s => `<span class="skill-tag">${s}</span>`).join('')}${skills.length > 5 ? `<span class="skill-tag">+${skills.length-5}</span>` : ''}</div>` : ''}
    <div class="flex-between">
      <span style="font-size:.75rem;color:var(--text-muted);">${formatDate(job.created_at)}</span>
      <div style="display:flex;gap:var(--sp-2);">
        <button class="btn btn-primary btn-sm" onclick="viewApplicants(${job.id},'${job.title.replace(/'/g,"\\'")}')">View Applicants</button>
        <button class="btn btn-danger btn-sm" onclick="deleteJob(${job.id})">Delete</button>
      </div>
    </div>
  </div>`;
}

// ─── View Applicants ──────────────────────────────────────────────────────────
async function viewApplicants(jobId, jobTitle) {
  document.getElementById('applicantsJobTitle').textContent = `Applicants — ${jobTitle}`;
  document.getElementById('applicantsList').innerHTML = '<div class="empty-state"><div class="spinner" style="width:32px;height:32px;border-width:3px;"></div></div>';
  showSection('applicants');

  try {
    const res = await API.getApplicants(jobId);
    const applicants = res.applicants || [];

    if (applicants.length === 0) {
      document.getElementById('applicantsList').innerHTML = `<div class="empty-state"><div class="empty-state-icon"><i data-lucide="user"></i></div><h3>No applicants yet</h3></div>`;
      refreshIcons();
      return;
    }

    document.getElementById('statShortlisted').textContent = applicants.filter(a => a.status === 'shortlisted').length;

    document.getElementById('applicantsList').innerHTML = applicants.map((a, i) => {
      const match = Math.round(a.match_score || 0);
      const vScore = Math.round(a.avg_verification_score || 0);
      const scoreColor = getScoreColor(match);
      const rank = i + 1;
      const rankEmoji = rank === 1 ? '<i data-lucide="medal" style="color:var(--accent-yellow);"></i>' : rank === 2 ? '<i data-lucide="medal" style="color:var(--text-secondary);"></i>' : rank === 3 ? '<i data-lucide="medal" style="color:#cd7f32;"></i>' : `#${rank}`;

      const isShortlisted = a.status === 'shortlisted';

      return `<div class="applicant-card ${isShortlisted ? 'shortlisted-highlight' : ''}" onclick="openApplicantModal(${JSON.stringify(a).replace(/"/g,'&quot;')})">
        <div class="flex" style="gap:var(--sp-4);align-items:flex-start;">
          <div style="font-size:1.5rem;width:40px;flex-shrink:0;text-align:center;padding-top:4px;">${rankEmoji}</div>
          <div style="flex:1;">
            <div class="flex-between" style="margin-bottom:var(--sp-2);">
              <div>
                <div style="display:flex;align-items:center;gap:8px;">
                  <h4>${a.name}</h4>
                  ${isShortlisted ? `<span class="badge" style="background:var(--accent-green);color:white;font-size:0.65rem;padding:2px 8px;border:none;"><i data-lucide="check" style="width:10px;height:10px;"></i> SHORTLISTED</span>` : ''}
                </div>
                <div style="font-size:.8rem;color:var(--text-muted);">${a.email}${a.github_username ? ` · <i data-lucide="git-branch" style="width:12px;height:12px;"></i> @${a.github_username}` : ''}</div>
              </div>
              <div style="text-align:right;">
                <div style="font-size:1.6rem;font-weight:800;color:${scoreColor}">${match}%</div>
                <div style="font-size:.7rem;color:var(--text-muted);">Match</div>
              </div>
            </div>
            <div class="progress-bar" style="margin-bottom:var(--sp-3);"><div class="progress-fill" style="width:${match}%;background:${scoreColor}"></div></div>
            <div class="flex-between">
              <div class="flex" style="gap:var(--sp-2);align-items:center;flex-wrap:wrap;">
                ${getVerificationBadge(a.trust_status || 'PENDING')}
                <span style="font-size:.78rem;color:var(--text-secondary);">GitScore: ${vScore}/100</span>
              </div>
              <div class="skill-tags">${(a.skills || []).slice(0,3).map(s => `<span class="skill-tag">${s.name}</span>`).join('')}</div>
            </div>
          </div>
        </div>
      </div>`;
    }).join('');
    refreshIcons();
  } catch (err) {
    showToast(err.message || 'Failed to load applicants', 'error');
  }
}

// ─── Applicant Modal ──────────────────────────────────────────────────────────
function openApplicantModal(a) {
  document.getElementById('modalApplicantName').textContent = a.name;
  const match = Math.round(a.match_score || 0);
  const vScore = Math.round(a.avg_verification_score || 0);
  const missing = a.missing_skills || [];

  document.getElementById('modalApplicantContent').innerHTML = `
    <div style="display:flex;flex-direction:column;gap:var(--sp-5);">
      <div class="flex-between">
        <div>
          <div style="font-size:.85rem;color:var(--text-muted);">${a.email}</div>
          ${a.github_username ? `<a href="https://github.com/${a.github_username}" target="_blank" style="font-size:.85rem;display:flex;align-items:center;gap:4px;"><i data-lucide="git-branch" style="width:14px;height:14px;"></i> @${a.github_username}</a>` : ''}
        </div>
        <div style="display:flex;gap:var(--sp-4);text-align:center;">
          <div>
            <div style="font-size:1.8rem;font-weight:800;color:${getScoreColor(match)}">${match}%</div>
            <div style="font-size:.72rem;color:var(--text-muted);">Match</div>
          </div>
          <div>
            <div style="font-size:1.8rem;font-weight:800;color:${getScoreColor(vScore)}">${vScore}</div>
            <div style="font-size:.72rem;color:var(--text-muted);">Trust Score</div>
          </div>
        </div>
      </div>

      ${a.feedback ? `<div style="background:rgba(255,255,255,0.04);border-radius:var(--r-md);padding:var(--sp-3);font-size:.82rem;color:var(--text-secondary);display:flex;align-items:center;gap:6px;"><i data-lucide="lightbulb" style="width:16px;height:16px;"></i> ${a.feedback}</div>` : ''}

      <div>
        <div class="section-title">Skills (${(a.skills||[]).length})</div>
        <div class="skill-tags">${(a.skills||[]).map(s => `<span class="skill-tag">${s.name} <span style="opacity:.6">${Math.round(s.confidence)}%</span></span>`).join('') || '<span style="color:var(--text-muted)">None</span>'}</div>
      </div>

      ${missing.length ? `<div><div class="section-title">Missing Skills</div><div class="skill-tags">${missing.map(s => `<span class="badge badge-unverified">${s}</span>`).join('')}</div></div>` : ''}

      ${(a.projects||[]).length ? `<div>
        <div class="section-title">Projects (${a.projects.length})</div>
        ${a.projects.map(p => `<div style="display:flex;align-items:center;gap:var(--sp-3);padding:var(--sp-3) 0;border-bottom:1px solid var(--border-default);">
          <div style="flex:1;">
            <div style="font-weight:500;font-size:.9rem;">${p.project_name}</div>
            <a href="${p.github_url}" target="_blank" style="font-size:.78rem;color:var(--text-muted);display:flex;align-items:center;gap:4px;"><i data-lucide="git-branch" style="width:12px;height:12px;"></i> ${p.github_url.replace('https://github.com/','')}</a>
          </div>
          <div style="text-align:center;">
            <div style="font-size:1rem;font-weight:700;color:${getScoreColor(p.project_score||0)}">${Math.round(p.project_score||0)}</div>
            <div style="font-size:.7rem;color:var(--text-muted)">AI Score</div>
          </div>
          ${getVerificationBadge(p.verification_status || 'PENDING')}
        </div>`).join('')}
      </div>` : ''}

      <div class="divider"></div>
      
      <div class="flex" style="gap:var(--sp-3);">
        ${a.status !== 'shortlisted' ? 
          `<button id="shortlistBtn" class="btn btn-primary" style="flex:1;background:var(--accent-green);border-color:var(--accent-green);" onclick="updateStatus(${a.application_id}, 'shortlisted')"><i data-lucide="check-circle" style="width:18px;height:18px;"></i> Shortlist Applicant</button>` :
          `<button id="shortlistBtn" class="btn btn-ghost" style="flex:1;color:var(--accent-red);" onclick="updateStatus(${a.application_id}, 'reviewed')"><i data-lucide="rotate-ccw" style="width:18px;height:18px;"></i> Un-shortlist</button>`
        }
        ${a.status !== 'rejected' ?
          `<button id="rejectBtn" class="btn btn-danger" style="flex:1;" onclick="updateStatus(${a.application_id}, 'rejected')"><i data-lucide="x-circle" style="width:18px;height:18px;"></i> Reject</button>` :
          `<button id="rejectBtn" class="btn btn-ghost" style="flex:1;color:var(--text-muted);" onclick="updateStatus(${a.application_id}, 'reviewed')"><i data-lucide="rotate-ccw" style="width:18px;height:18px;"></i> Undo Reject</button>`
        }
      </div>
    </div>`;

  document.getElementById('applicantModal').classList.add('open');
  refreshIcons();
}

async function updateStatus(appId, status) {
  try {
    const btn = status === 'shortlisted' ? 'shortlistBtn' : 'rejectBtn';
    setLoading(btn, true, 'Updating...');
    await API.updateApplicationStatus(appId, status);
    showToast(`Applicant status updated to ${status}`);
    closeModal('applicantModal');
    // Refresh the list - we need the current jobId
    const activeJobId = myJobs.find(j => document.getElementById('applicantsJobTitle').textContent.includes(j.title)).id;
    await viewApplicants(activeJobId, document.getElementById('applicantsJobTitle').textContent.replace('Applicants — ', ''));
  } catch (err) {
    showToast(err.message || 'Update failed', 'error');
  } finally {
    setLoading('shortlistBtn', false);
    setLoading('rejectBtn', false);
  }
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

// ─── Delete Job ───────────────────────────────────────────────────────────────
async function deleteJob(jobId) {
  if (!confirm('Remove this job posting?')) return;
  try {
    await API.deleteJob(jobId);
    showToast('Job removed');
    await loadMyJobs();
  } catch (err) {
    showToast(err.message || 'Delete failed', 'error');
  }
}

function doLogout() {
  clearAuth();
  window.location.href = 'index.html';
}
