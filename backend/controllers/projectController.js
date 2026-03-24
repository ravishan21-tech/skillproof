const fs = require('fs');
const path = require('path');
const db = require('../config/db');
const { analyzeProject } = require('../services/aiService');
const { computeVerificationScore } = require('../services/githubService');

/**
 * POST /api/projects/upload
 */
const uploadProject = async (req, res) => {
  let filePath = null;

  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'ZIP file is required' });
    }

    const { project_name, github_url } = req.body;
    if (!project_name || !github_url) {
      return res.status(400).json({ success: false, message: 'Project name and GitHub URL required' });
    }

    filePath = req.file.path;

    // 1. Analyze with Flask AI
    let aiResult;
    try {
      aiResult = await analyzeProject(filePath);
    } catch (aiErr) {
      console.warn('AI analysis failed, using defaults:', aiErr.message);
      aiResult = { skills: [], project_score: 0 };
    }

    const { skills = [], project_score = 0 } = aiResult;

    // 2. Get user's GitHub username
    const [userRows] = await db.query('SELECT github_username FROM users WHERE id = ?', [req.user.id]);
    const github_username = userRows[0]?.github_username;

    // 3. Store project (no file stored)
    const [projectResult] = await db.query(
      `INSERT INTO projects (user_id, project_name, github_url, project_score, languages, frameworks, file_count)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        project_name,
        github_url,
        project_score,
        JSON.stringify(skills.filter(s => s.type === 'language').map(s => s.name)),
        JSON.stringify(skills.filter(s => s.type === 'framework').map(s => s.name)),
        aiResult.file_count || 0
      ]
    );
    const projectId = projectResult.insertId;

    // 4. Store skills for project and aggregate to user profile
    for (const skill of skills) {
      await db.query('INSERT IGNORE INTO skills (name) VALUES (?)', [skill.name]);
      const [skillRow] = await db.query('SELECT id FROM skills WHERE name = ?', [skill.name]);
      const skillId = skillRow[0].id;

      await db.query(
        `INSERT INTO project_skills (project_id, skill_id, confidence) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE confidence = ?`,
        [projectId, skillId, skill.confidence, skill.confidence]
      );

      // Aggregate to user skills
      await db.query(
        `INSERT INTO user_skills (user_id, skill_id, confidence, source) VALUES (?, ?, ?, 'ai_analyzed')
         ON DUPLICATE KEY UPDATE confidence = GREATEST(confidence, ?), source = 'ai_analyzed'`,
        [req.user.id, skillId, skill.confidence, skill.confidence]
      );
    }

    // 5. Run GitHub verification
    const verification = await computeVerificationScore(github_url, github_username);

    await db.query(
      `INSERT INTO project_verification 
       (project_id, verification_score, status, ownership_score, contributor_score, commit_ratio, is_fork, details)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         verification_score = ?, status = ?, ownership_score = ?, contributor_score = ?,
         commit_ratio = ?, is_fork = ?, details = ?, last_checked = NOW()`,
      [
        projectId,
        verification.verification_score, verification.status,
        verification.ownership_score, verification.contributor_score,
        verification.commit_ratio, verification.is_fork,
        JSON.stringify(verification.details),
        // ON DUPLICATE KEY values
        verification.verification_score, verification.status,
        verification.ownership_score, verification.contributor_score,
        verification.commit_ratio, verification.is_fork,
        JSON.stringify(verification.details)
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Project uploaded and analyzed',
      project: {
        id: projectId,
        project_name,
        github_url,
        project_score,
        skills,
        verification
      }
    });
  } catch (err) {
    console.error('Upload project error:', err);
    res.status(500).json({ success: false, message: 'Project analysis failed' });
  } finally {
    // Always delete temp file
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
};

/**
 * GET /api/projects
 */
const getProjects = async (req, res) => {
  try {
    const userId = req.query.userId || req.user.id;

    const [projects] = await db.query(
      `SELECT p.*, 
        pv.verification_score, pv.status as verification_status, pv.is_fork,
        pv.ownership_score, pv.contributor_score, pv.commit_ratio, pv.details as verification_details
       FROM projects p
       LEFT JOIN project_verification pv ON p.id = pv.project_id
       WHERE p.user_id = ?
       ORDER BY p.created_at DESC`,
      [userId]
    );

    // Attach skills per project
    for (const project of projects) {
      const [skills] = await db.query(
        `SELECT s.name, ps.confidence FROM project_skills ps 
         JOIN skills s ON ps.skill_id = s.id WHERE ps.project_id = ?`,
        [project.id]
      );
      project.skills = skills;

      // Parse JSON fields
      if (project.verification_details && typeof project.verification_details === 'string') {
        project.verification_details = JSON.parse(project.verification_details);
      }
      if (project.languages && typeof project.languages === 'string') {
        project.languages = JSON.parse(project.languages);
      }
      if (project.frameworks && typeof project.frameworks === 'string') {
        project.frameworks = JSON.parse(project.frameworks);
      }
    }

    res.json({ success: true, projects });
  } catch (err) {
    console.error('Get projects error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * POST /api/projects/:id/verify
 * Re-run GitHub verification
 */
const verifyProject = async (req, res) => {
  try {
    const projectId = req.params.id;

    const [rows] = await db.query(
      `SELECT p.github_url, u.github_username 
       FROM projects p JOIN users u ON p.user_id = u.id
       WHERE p.id = ? AND p.user_id = ?`,
      [projectId, req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    const { github_url, github_username } = rows[0];
    const verification = await computeVerificationScore(github_url, github_username);

    await db.query(
      `INSERT INTO project_verification 
       (project_id, verification_score, status, ownership_score, contributor_score, commit_ratio, is_fork, details)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         verification_score = ?, status = ?, ownership_score = ?, contributor_score = ?,
         commit_ratio = ?, is_fork = ?, details = ?, last_checked = NOW()`,
      [
        projectId,
        verification.verification_score, verification.status,
        verification.ownership_score, verification.contributor_score,
        verification.commit_ratio, verification.is_fork,
        JSON.stringify(verification.details),
        verification.verification_score, verification.status,
        verification.ownership_score, verification.contributor_score,
        verification.commit_ratio, verification.is_fork,
        JSON.stringify(verification.details)
      ]
    );

    res.json({ success: true, verification });
  } catch (err) {
    console.error('Verify project error:', err);
    res.status(500).json({ success: false, message: 'Verification failed' });
  }
};

module.exports = { uploadProject, getProjects, verifyProject };
