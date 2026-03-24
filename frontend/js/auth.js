// auth.js — Login / Register logic

// Redirect if already logged in
if (isLoggedIn()) {
  const u = getUser();
  window.location.href = u.role === 'recruiter' ? 'recruiter.html' : 'applicant.html';
}

// Tab switching
function switchTab(tab) {
  document.getElementById('loginTab').classList.toggle('active', tab === 'login');
  document.getElementById('registerTab').classList.toggle('active', tab === 'register');
  const btns = document.querySelectorAll('#authTabs .tab-btn');
  btns[0].classList.toggle('active', tab === 'login');
  btns[1].classList.toggle('active', tab === 'register');
}

// Role toggle UI
document.querySelectorAll('.role-option').forEach(opt => {
  opt.addEventListener('click', () => {
    document.querySelectorAll('.role-option').forEach(o => o.classList.remove('selected'));
    opt.classList.add('selected');
  });
});

// Login
document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  setLoading('loginBtn', true, 'Signing in...');
  try {
    const res = await API.login({
      email: document.getElementById('loginEmail').value.trim(),
      password: document.getElementById('loginPassword').value
    });
    setAuth(res.token, res.user);
    showToast('Welcome back, ' + res.user.name + '!');
    setTimeout(() => {
      window.location.href = res.user.role === 'recruiter' ? 'recruiter.html' : 'applicant.html';
    }, 600);
  } catch (err) {
    showToast(err.message || 'Login failed', 'error');
  } finally {
    setLoading('loginBtn', false, 'Sign In');
  }
});

// Register
document.getElementById('registerForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const role = document.querySelector('input[name="role"]:checked').value;
  setLoading('registerBtn', true, 'Creating account...');
  try {
    const res = await API.register({
      name: document.getElementById('regName').value.trim(),
      email: document.getElementById('regEmail').value.trim(),
      password: document.getElementById('regPassword').value,
      role,
      github_username: document.getElementById('regGithub').value.trim() || null
    });
    setAuth(res.token, res.user);
    showToast('Account created! Welcome to Skillproof');
    setTimeout(() => {
      window.location.href = role === 'recruiter' ? 'recruiter.html' : 'applicant.html';
    }, 700);
  } catch (err) {
    showToast(err.message || 'Registration failed', 'error');
  } finally {
    setLoading('registerBtn', false, 'Create Account');
  }
});
