// applicant.js — Applicant Dashboard Logic

if (redirectIfNotLoggedIn('applicant')) { /* stop */ }

let currentUser = getUser();
let allProjects = [];
let pendingSkills = [];

// ─── Initialize ──────────────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', async () => {
  // Set user info in sidebar
  document.getElementById('welcomeName').textContent = currentUser.name.split(' ')[0];
  document.getElementById('sidebarName').textContent = currentUser.name;
  document.getElementById('sidebarEmail').textContent = currentUser.email;
  document.getElementById('userAvatarSmall').textContent = currentUser.name[0].toUpperCase();

  // Load full profile
  try {
    const res = await API.getProfile();
    currentUser = { ...currentUser, ...res.user };
    if (!currentUser.github_username) {
      document.getElementById('githubBanner').style.display = 'block';
    }
    if (document.getElementById('githubInput')) {
      document.getElementById('githubInput').value = currentUser.github_username || '';
      document.getElementById('bioInput').value = currentUser.bio || '';
    }
    renderAllSkills(res.user.skills || []);
  } catch {}

  await loadProjects();
  setupFileDropZone();
  setupUploadForm();
  await loadApplications();
});

// ─── Section Navigation ───────────────────────────────────────────────────────
function showSection(id) {
  document.querySelectorAll('.section-page').forEach(s => s.style.display = 'none');
  document.getElementById('section-' + id).style.display = 'block';
  document.querySelectorAll('.nav-item').forEach(btn => btn.classList.remove('active'));
  const idx = { overview:0, projects:1, upload:2, skills:3, applications:4 };
  const target = document.querySelectorAll('.nav-item')[idx[id]];
  if (target) target.classList.add('active');
}

// ─── Load Projects ────────────────────────────────────────────────────────────
async function loadProjects() {
  try {
    const res = await API.getProjects();
    allProjects = res.projects || [];
    renderOverview();
    renderProjectList();
    refreshIcons();
  } catch (err) {
    console.error('Load projects error:', err);
  }
}

function renderOverview() {
  document.getElementById('statProjects').textContent = allProjects.length;
  const verified = allProjects.filter(p => p.verification_status === 'VERIFIED').length;
  document.getElementById('statVerified').textContent = verified;

  // Collect unique skills
  const skillMap = {};
  allProjects.forEach(p => {
    (p.skills || []).forEach(s => {
      if (!skillMap[s.name]) skillMap[s.name] = s.confidence;
    });
  });
  document.getElementById('statSkills').textContent = Object.keys(skillMap).length;

  // Overview Projects (latest 3)
  const recent = allProjects.slice(0, 3);
  const container = document.getElementById('overviewProjects');
  if (recent.length === 0) {
    container.innerHTML = `<div class="empty-state"><div class="empty-state-icon"><i data-lucide="folder"></i></div><h3>No projects yet</h3><button class="btn btn-primary" style="margin-top:var(--sp-4);" onclick="showSection('upload')">Upload Project</button></div>`;
    return;
  }
  container.innerHTML = recent.map(p => renderProjectCard(p)).join('');

  // Top skills
  const topSkills = Object.entries(skillMap).sort((a,b) => b[1]-a[1]).slice(0, 10);
  document.getElementById('overviewSkills').innerHTML = topSkills.length
    ? topSkills.map(([name, conf]) => `<span class="skill-tag">${name} <span style="opacity:.6;font-size:.72rem">${conf}%</span></span>`).join('')
    : '<span style="color:var(--text-muted);font-size:.85rem;">Upload a project to detect skills</span>';
}

function renderProjectCard(p) {
  const status = p.verification_status || 'PENDING';
  const scoreColor = getScoreColor(p.project_score || 0);
  const vScore = p.verification_score || 0;

  return `
    <div class="project-card" onclick="openProjectModal(${p.id})">
      <div class="flex-between" style="margin-bottom:var(--sp-3);">
        <div>
          <h4 style="margin-bottom:4px;">${p.project_name}</h4>
          <a href="${p.github_url}" target="_blank" style="font-size:.8rem;color:var(--text-muted);" onclick="event.stopPropagation()">
            <i data-lucide="git-branch" style="width:14px;height:14px;"></i> ${p.github_url.replace('https://github.com/', '')}
          </a>
        </div>
        <div style="text-align:center;">
          <div class="score-circle" style="background:${scoreColor}22;border:2px solid ${scoreColor};color:${scoreColor};">${Math.round(p.project_score || 0)}</div>
          <div style="font-size:.7rem;color:var(--text-muted);margin-top:2px;">AI Score</div>
        </div>
      </div>
      <div class="flex-between" style="margin-bottom:var(--sp-3);">
        ${getVerificationBadge(status)}
        <span style="font-size:.8rem;color:var(--text-secondary);">Verified: ${vScore}/100</span>
      </div>
      <div class="skill-tags">
        ${(p.skills || []).slice(0,5).map(s => `<span class="skill-tag">${s.name}</span>`).join('')}
      </div>
      <div class="flex-between" style="margin-top:var(--sp-3);">
        <span style="font-size:.75rem;color:var(--text-muted);">${formatDate(p.analyzed_at)}</span>
        <button class="btn btn-ghost btn-sm" onclick="event.stopPropagation();reVerify(${p.id})"><i data-lucide="rotate-cw" style="width:12px;height:12px;"></i> Re-verify</button>
      </div>
    </div>`;
}

function renderProjectList() {
  const container = document.getElementById('projectList');
  if (allProjects.length === 0) {
    container.innerHTML = `<div class="empty-state"><div class="empty-state-icon"><i data-lucide="folder"></i></div><h3>No projects analyzed yet</h3><button class="btn btn-primary" style="margin-top:var(--sp-4);" onclick="showSection('upload')">Upload Project</button></div>`;
    return;
  }
  container.innerHTML = allProjects.map(p => renderProjectCard(p)).join('');
}

// ─── File Drop Zone ───────────────────────────────────────────────────────────
function setupFileDropZone() {
  const drop = document.getElementById('fileDrop');
  const input = document.getElementById('fileInput');
  if (!drop || !input) return;

  drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('dragover'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('dragover'));
  drop.addEventListener('drop', e => {
    e.preventDefault(); drop.classList.remove('dragover');
    const file = e.dataTransfer.files[0];
    if (file) { input.files = e.dataTransfer.files; updateDropText(file); }
  });

  input.addEventListener('change', () => {
    if (input.files[0]) updateDropText(input.files[0]);
  });
}

function updateDropText(file) {
  document.getElementById('fileDropText').innerHTML =
    `<strong><i data-lucide="check-circle" style="color:var(--accent-green);vertical-align:text-bottom;"></i> ${file.name}</strong><br/><span style="color:var(--text-muted);font-size:.82rem;">${(file.size/1024/1024).toFixed(2)} MB</span>`;
  refreshIcons();
}

// ─── Upload Form ──────────────────────────────────────────────────────────────
function setupUploadForm() {
  const form = document.getElementById('uploadForm');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const file = document.getElementById('fileInput').files[0];
    if (!file) { showToast('Please select a ZIP file', 'error'); return; }

    const progressEl = document.getElementById('uploadProgress');
    const statusEl = document.getElementById('uploadStatus');
    const fillEl = document.getElementById('progressFill');

    progressEl.style.display = 'block';
    setLoading('uploadBtn', true, 'Uploading...');

    const steps = [
      [20, 'Uploading ZIP...'],
      [40, 'AI analyzing files...'],
      [65, 'Detecting tech stack...'],
      [80, 'Verifying GitHub...'],
      [95, 'Storing results...']
    ];

    let stepIdx = 0;
    const interval = setInterval(() => {
      if (stepIdx < steps.length) {
        fillEl.style.width = steps[stepIdx][0] + '%';
        statusEl.textContent = steps[stepIdx][1];
        stepIdx++;
      }
    }, 1200);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('project_name', document.getElementById('uploadName').value.trim());
      formData.append('github_url', document.getElementById('uploadGithub').value.trim());

      const res = await API.uploadProject(formData);

      clearInterval(interval);
      fillEl.style.width = '100%';
      statusEl.textContent = 'Complete!';

      showToast('Project analyzed successfully!');
      form.reset();
      document.getElementById('fileDropText').innerHTML = '<strong>Click to select</strong> or drag & drop<br/><span style="color:var(--text-muted);font-size:.82rem;">ZIP files only · Max 10 MB</span>';

      setTimeout(async () => {
        progressEl.style.display = 'none';
        await loadProjects();
        showSection('projects');
      }, 1200);
    } catch (err) {
      clearInterval(interval);
      showToast(err.message || 'Upload failed', 'error');
      progressEl.style.display = 'none';
    } finally {
      setLoading('uploadBtn', false, '🚀 Analyze Project');
    }
  });
}

// ─── Re-verify Project ────────────────────────────────────────────────────────
async function reVerify(projectId) {
  try {
    showToast('🔄 Re-verifying with GitHub...', 'info');
    const res = await API.verifyProject(projectId);
    showToast(`Verification complete: ${res.verification.status} (${res.verification.verification_score}/100)`);
    await loadProjects();
  } catch (err) {
    showToast(err.message || 'Verification failed', 'error');
  }
}

// ─── Project Modal ────────────────────────────────────────────────────────────
function openProjectModal(projectId) {
  const project = allProjects.find(p => p.id === projectId);
  if (!project) return;

  document.getElementById('modalProjectName').textContent = project.project_name;

  const vDetails = project.verification_details || [];
  const vScore = project.verification_score || 0;
  const vStatus = project.verification_status || 'PENDING';

  document.getElementById('modalProjectContent').innerHTML = `
    <div style="display:flex;flex-direction:column;gap:var(--sp-5);">
      <div class="flex-between">
        <div>
          ${getVerificationBadge(vStatus)}
          <div style="margin-top:6px;"><a href="${project.github_url}" target="_blank"><i data-lucide="git-branch" style="width:14px;height:14px;"></i> ${project.github_url}</a></div>
        </div>
        <div style="text-align:center;">
          <div style="font-size:2rem;font-weight:800;color:var(--accent-primary);">${Math.round(project.project_score || 0)}</div>
          <div style="font-size:.75rem;color:var(--text-muted);">AI Score</div>
        </div>
      </div>

      <div class="verification-panel">
        <div style="font-size:.85rem;font-weight:600;color:var(--text-secondary);margin-bottom:var(--sp-3);">🛡 GitHub Verification</div>
        <div class="verification-row">
          <span class="v-label">Verification Score</span>
          <span class="v-value" style="color:${getScoreColor(vScore)}">${vScore}/100</span>
        </div>
        <div class="verification-row">
          <span class="v-label">Ownership</span>
          <span class="v-value">${project.ownership_score || 0}/40 pts</span>
        </div>
        <div class="verification-row">
          <span class="v-label">Contributor</span>
          <span class="v-value">${project.contributor_score || 0}/30 pts</span>
        </div>
        <div class="verification-row">
          <span class="v-label">Commit Ratio</span>
          <span class="v-value">${project.commit_ratio || 0}%</span>
        </div>
        ${project.is_fork ? '<div class="verification-row"><span class="v-label">Fork Penalty</span><span class="v-value" style="color:var(--accent-yellow)">-15 pts</span></div>' : ''}
      </div>

      ${vDetails.length ? `<div>
        <div class="section-title">Details</div>
        ${vDetails.map(d => `<div style="font-size:.85rem;color:var(--text-secondary);padding:4px 0;">✦ ${d}</div>`).join('')}
      </div>` : ''}

      <div>
        <div class="section-title">Skills Detected</div>
        <div class="skill-tags">${(project.skills || []).map(s => `<span class="skill-tag">${s.name} <span style="opacity:.6">${s.confidence}%</span></span>`).join('') || '<span style="color:var(--text-muted)">None detected</span>'}</div>
      </div>

      <div>
        <div class="section-title">Stats</div>
        <div style="font-size:.85rem;color:var(--text-secondary);">Files: ${project.file_count || 0} · Analyzed: ${formatDate(project.analyzed_at)}</div>
      </div>
    </div>`;

  document.getElementById('projectModal').classList.add('open');
  refreshIcons();
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

// ─── Skills ───────────────────────────────────────────────────────────────────
function renderAllSkills(skills) {
  const container = document.getElementById('allSkillsList');
  if (!container) return;
  if (!skills || skills.length === 0) {
    container.innerHTML = '<span style="color:var(--text-muted);font-size:.85rem;">No skills yet</span>';
    return;
  }
  container.innerHTML = skills.map(s => `<span class="skill-tag">${s.name} <span style="opacity:.6;font-size:.72rem">${Math.round(s.confidence)}%</span></span>`).join('');
}

function addSkillManual() {
  const input = document.getElementById('newSkillInput');
  const skillName = input.value.trim();
  if (!skillName) return;

  const skills = skillName.split(',').map(s => s.trim()).filter(Boolean);
  skills.forEach(s => {
    if (!pendingSkills.find(ps => ps.name.toLowerCase() === s.toLowerCase())) {
      pendingSkills.push({ name: s, confidence: 80 });
    }
  });

  renderPendingSkills();
  input.value = '';
}

function renderPendingSkills() {
  document.getElementById('manualSkillsList').innerHTML = pendingSkills.map((s, i) =>
    `<span class="skill-tag" style="cursor:pointer;" onclick="removeSkill(${i})">${s.name} <i data-lucide="x" style="width:12px;height:12px;"></i></span>`
  ).join('');
  refreshIcons();

  if (pendingSkills.length > 0) {
    if (!document.getElementById('saveSkillsBtn')) {
      const btn = document.createElement('button');
      btn.id = 'saveSkillsBtn';
      btn.className = 'btn btn-primary btn-sm';
      btn.style.marginTop = 'var(--sp-3)';
      btn.textContent = `Save ${pendingSkills.length} Skill(s)`;
      btn.onclick = saveSkills;
      document.getElementById('manualSkillsList').after(btn);
    } else {
      document.getElementById('saveSkillsBtn').textContent = `Save ${pendingSkills.length} Skill(s)`;
    }
  }
}

function removeSkill(i) {
  pendingSkills.splice(i, 1);
  renderPendingSkills();
}

document.getElementById('newSkillInput')?.addEventListener('keydown', e => {
  if (e.key === 'Enter') { e.preventDefault(); addSkillManual(); }
});

async function saveSkills() {
  if (pendingSkills.length === 0) return;
  try {
    await API.addSkills(pendingSkills);
    showToast(`✅ ${pendingSkills.length} skills saved`);
    pendingSkills = [];
    renderPendingSkills();
    const profile = await API.getProfile();
    renderAllSkills(profile.user.skills || []);
  } catch (err) {
    showToast(err.message || 'Failed to save skills', 'error');
  }
}

async function saveProfile() {
  try {
    await API.updateProfile({
      name: currentUser.name,
      github_username: document.getElementById('githubInput').value.trim(),
      bio: document.getElementById('bioInput').value.trim()
    });
    showToast('✅ Profile saved');
    document.getElementById('githubBanner').style.display = 'none';
  } catch (err) {
    showToast(err.message || 'Save failed', 'error');
  }
}

// ─── Applications ─────────────────────────────────────────────────────────────
async function loadApplications() {
  try {
    const res = await API.getMyApplications();
    const apps = res.applications || [];
    const container = document.getElementById('applicationList');
    if (apps.length === 0) {
      container.innerHTML = `<div class="empty-state"><div class="empty-state-icon"><i data-lucide="file-text"></i></div><h3>No applications yet</h3><button class="btn btn-primary" style="margin-top:var(--sp-4);" onclick="window.location.href='jobs.html'">Browse Jobs</button></div>`;
      refreshIcons();
      return;
    }
    const statusColors = { pending:'var(--text-muted)', reviewed:'var(--accent-blue)', shortlisted:'var(--accent-green)', rejected:'var(--accent-red)' };
    container.innerHTML = apps.map(app => {
      const score = Math.round(app.match_score || 0);
      const scoreColor = getScoreColor(score);
      return `<div class="card" style="margin-bottom:var(--sp-4);">
        <div class="flex-between" style="margin-bottom:var(--sp-3);">
          <div>
            <h4>${app.title}</h4>
            <div style="font-size:.82rem;color:var(--text-muted);">${app.company_name} · ${app.job_type}</div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:1.5rem;font-weight:800;color:${scoreColor}">${score}%</div>
            <div style="font-size:.72rem;color:var(--text-muted);">Match Score</div>
          </div>
        </div>
        <div class="progress-bar" style="margin-bottom:var(--sp-3);"><div class="progress-fill" style="width:${score}%;background:${scoreColor}"></div></div>
        <div class="flex-between">
          <div>
            <span style="font-size:.8rem;color:${statusColors[app.status] || 'var(--text-muted)'};">● ${app.status}</span>
            ${app.deadline ? `<span style="font-size:.75rem;color:var(--accent-red);margin-left:8px;">Deadline: ${formatDate(app.deadline)}</span>` : ''}
          </div>
          <span style="font-size:.75rem;color:var(--text-muted);">${formatDate(app.applied_at)}</span>
        </div>
        ${app.feedback ? `<div style="margin-top:var(--sp-3);font-size:.8rem;color:var(--text-secondary);background:rgba(255,255,255,0.04);padding:8px 12px;border-radius:var(--r-md);"><i data-lucide="lightbulb" style="width:14px;height:14px;vertical-align:text-bottom;"></i> ${app.feedback}</div>` : ''}
      </div>`;
    }).join('');
    refreshIcons();
  } catch {}
}

function doLogout() {
  clearAuth();
  window.location.href = 'index.html';
}
