const axios = require('axios');
const { githubToken } = require('../config/config');

const githubAPI = axios.create({
  baseURL: 'https://api.github.com',
  headers: {
    Accept: 'application/vnd.github.v3+json',
    ...(githubToken ? { Authorization: `token ${githubToken}` } : {})
  },
  timeout: 10000
});

/**
 * Parse GitHub URL to extract owner and repo
 */
const parseGitHubUrl = (url) => {
  const match = url.match(/github\.com\/([^/]+)\/([^/]+?)(?:\.git)?(?:\/|$)/);
  if (!match) throw new Error('Invalid GitHub URL format');
  return { owner: match[1], repo: match[2] };
};

/**
 * Get repository metadata
 */
const getRepo = async (owner, repo) => {
  const { data } = await githubAPI.get(`/repos/${owner}/${repo}`);
  return data;
};

/**
 * Check ownership — 40 points
 */
const checkOwnership = async (owner, repo, githubUsername) => {
  try {
    const repoData = await getRepo(owner, repo);
    if (repoData.owner.login.toLowerCase() === githubUsername.toLowerCase()) {
      return { score: 40, detail: 'Repository owner', isFork: repoData.fork };
    }
    return { score: 0, detail: 'Not repository owner', isFork: repoData.fork };
  } catch {
    return { score: 0, detail: 'Repository not accessible', isFork: false };
  }
};

/**
 * Check contributor presence — 30 points
 */
const checkContributor = async (owner, repo, githubUsername) => {
  try {
    const { data } = await githubAPI.get(`/repos/${owner}/${repo}/contributors`, {
      params: { per_page: 100 }
    });
    const isContributor = data.some(
      c => c.login.toLowerCase() === githubUsername.toLowerCase()
    );
    if (isContributor) {
      return { score: 30, detail: 'Active contributor' };
    }
    return { score: 0, detail: 'Not listed as contributor' };
  } catch {
    return { score: 0, detail: 'Could not verify contributors' };
  }
};

/**
 * Analyze commit ratio — 30 points
 */
const analyzeCommits = async (owner, repo, githubUsername) => {
  try {
    const [allRes, userRes] = await Promise.all([
      githubAPI.get(`/repos/${owner}/${repo}/commits`, { params: { per_page: 100 } }),
      githubAPI.get(`/repos/${owner}/${repo}/commits`, {
        params: { per_page: 100, author: githubUsername }
      })
    ]);

    const totalCommits = allRes.data.length;
    const userCommits = userRes.data.length;

    if (totalCommits === 0) return { score: 0, ratio: 0, detail: 'No commits found' };

    const ratio = Math.min(userCommits / totalCommits, 1);
    const score = Math.round(ratio * 30);
    const pct = Math.round(ratio * 100);

    return {
      score,
      ratio: pct,
      detail: `${pct}% commit contribution (${userCommits}/${totalCommits})`
    };
  } catch {
    return { score: 0, ratio: 0, detail: 'Could not analyze commits' };
  }
};

/**
 * Compute full verification result
 */
const computeVerificationScore = async (githubUrl, githubUsername) => {
  if (!githubUsername) {
    return {
      verification_score: 0,
      status: 'UNVERIFIED',
      ownership_score: 0,
      contributor_score: 0,
      commit_ratio: 0,
      is_fork: false,
      details: ['No GitHub username linked to profile']
    };
  }

  let owner, repo;
  try {
    ({ owner, repo } = parseGitHubUrl(githubUrl));
  } catch (e) {
    return {
      verification_score: 0,
      status: 'UNVERIFIED',
      ownership_score: 0,
      contributor_score: 0,
      commit_ratio: 0,
      is_fork: false,
      details: ['Invalid GitHub URL']
    };
  }

  const [ownerResult, contributorResult, commitResult] = await Promise.all([
    checkOwnership(owner, repo, githubUsername),
    checkContributor(owner, repo, githubUsername),
    analyzeCommits(owner, repo, githubUsername)
  ]);

  let totalScore = ownerResult.score + contributorResult.score + commitResult.score;

  // Fork penalty: reduce by 15 points
  if (ownerResult.isFork) {
    totalScore = Math.max(0, totalScore - 15);
  }

  totalScore = Math.min(100, totalScore);

  let status;
  if (totalScore >= 70) status = 'VERIFIED';
  else if (totalScore >= 40) status = 'PARTIAL';
  else status = 'UNVERIFIED';

  const details = [ownerResult.detail, contributorResult.detail, commitResult.detail];
  if (ownerResult.isFork) details.push('Repository is a fork (-15 pts)');

  return {
    verification_score: totalScore,
    status,
    ownership_score: ownerResult.score,
    contributor_score: contributorResult.score,
    commit_ratio: commitResult.ratio,
    is_fork: ownerResult.isFork,
    details
  };
};

module.exports = { computeVerificationScore, parseGitHubUrl };
