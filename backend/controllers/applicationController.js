const db = require('../config/db');
const { computeMatchScore } = require('../services/matchingService');

/**
 * POST /api/applications
 */
const applyToJob = async (req, res) => {
  try {
    const { job_id } = req.body;
    if (!job_id) return res.status(400).json({ success: false, message: 'Job ID required' });

    // Check job exists
    const [jobs] = await db.query('SELECT * FROM jobs WHERE id = ? AND is_active = TRUE', [job_id]);
    if (jobs.length === 0) return res.status(404).json({ success: false, message: 'Job not found' });

    const job = jobs[0];
    if (job.required_skills && typeof job.required_skills === 'string') {
      job.required_skills = JSON.parse(job.required_skills);
    }

    // Check if already applied
    const [existing] = await db.query(
      'SELECT id FROM applications WHERE applicant_id = ? AND job_id = ?',
      [req.user.id, job_id]
    );
    if (existing.length > 0) {
      return res.status(400).json({ success: false, message: 'You have already applied for this job' });
    }

    // Check deadline
    if (job.deadline && new Date(job.deadline) < new Date()) {
      return res.status(400).json({ success: false, message: 'Application deadline has passed' });
    }

    // Get applicant data
    const [skills] = await db.query(
      `SELECT s.name, us.confidence FROM user_skills us JOIN skills s ON us.skill_id = s.id WHERE us.user_id = ?`,
      [req.user.id]
    );
    const [projects] = await db.query(
      `SELECT project_score FROM projects WHERE user_id = ?`,
      [req.user.id]
    );
    const [verifications] = await db.query(
      `SELECT pv.verification_score FROM project_verification pv
       JOIN projects p ON pv.project_id = p.id WHERE p.user_id = ?`,
      [req.user.id]
    );

    // Compute match
    const matchResult = computeMatchScore(skills, projects, verifications, job);

    // Insert application
    const [result] = await db.query(
      `INSERT INTO applications (applicant_id, job_id, match_score, skills_match, missing_skills, feedback)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        req.user.id, job_id,
        matchResult.match_score, matchResult.skills_match,
        JSON.stringify(matchResult.missing_skills), matchResult.feedback
      ]
    );

    res.status(201).json({ success: true, message: 'Application submitted', matchResult });
  } catch (err) {
    console.error('Apply to job error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * GET /api/applications/job/:jobId
 * Recruiter: ranked applicants
 */
const getApplicants = async (req, res) => {
  try {
    const { jobId } = req.params;

    // Verify job belongs to this recruiter
    const [jobs] = await db.query('SELECT id FROM jobs WHERE id = ? AND company_id = ?', [jobId, req.user.id]);
    if (jobs.length === 0) return res.status(403).json({ success: false, message: 'Access denied' });

    const [applicants] = await db.query(
      `SELECT 
         a.id as application_id, a.match_score, a.skills_match, a.missing_skills, a.feedback, a.status, a.applied_at,
         u.id as user_id, u.name, u.email, u.github_username, u.avatar_url,
         AVG(pv.verification_score) as avg_verification_score,
         MAX(pv.status) as trust_status
       FROM applications a
       JOIN users u ON a.applicant_id = u.id
       LEFT JOIN projects p ON p.user_id = u.id
       LEFT JOIN project_verification pv ON pv.project_id = p.id
       WHERE a.job_id = ?
       GROUP BY a.id, u.id
       ORDER BY a.match_score DESC`,
      [jobId]
    );

    for (const applicant of applicants) {
      // Parse JSON fields
      if (applicant.missing_skills && typeof applicant.missing_skills === 'string') {
        applicant.missing_skills = JSON.parse(applicant.missing_skills);
      }

      // Get skills
      const [skills] = await db.query(
        `SELECT s.name, us.confidence FROM user_skills us JOIN skills s ON us.skill_id = s.id 
         WHERE us.user_id = ? ORDER BY us.confidence DESC LIMIT 8`,
        [applicant.user_id]
      );
      applicant.skills = skills;

      // Get projects
      const [projects] = await db.query(
        `SELECT p.project_name, p.github_url, p.project_score,
                pv.verification_score, pv.status as verification_status
         FROM projects p LEFT JOIN project_verification pv ON pv.project_id = p.id
         WHERE p.user_id = ?`,
        [applicant.user_id]
      );
      applicant.projects = projects;
    }

    res.json({ success: true, applicants });
  } catch (err) {
    console.error('Get applicants error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * GET /api/applications/my
 * Applicant's own applications
 */
const getMyApplications = async (req, res) => {
  try {
    const [applications] = await db.query(
      `SELECT a.*, j.title, j.description, j.skill_level, j.job_type, u.name as company_name
       FROM applications a
       JOIN jobs j ON a.job_id = j.id
       JOIN users u ON j.company_id = u.id
       WHERE a.applicant_id = ?
       ORDER BY a.applied_at DESC`,
      [req.user.id]
    );

    applications.forEach(app => {
      if (app.missing_skills && typeof app.missing_skills === 'string') {
        app.missing_skills = JSON.parse(app.missing_skills);
      }
    });

    res.json({ success: true, applications });
  } catch (err) {
    console.error('Get my applications error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * PATCH /api/applications/:id/status
 * Recruiter updates application status
 */
const updateApplicationStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ['pending', 'reviewed', 'shortlisted', 'rejected'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }

    await db.query(
      `UPDATE applications a JOIN jobs j ON a.job_id = j.id
       SET a.status = ? WHERE a.id = ? AND j.company_id = ?`,
      [status, req.params.id, req.user.id]
    );

    res.json({ success: true, message: 'Status updated' });
  } catch (err) {
    console.error('Update status error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

module.exports = { applyToJob, getApplicants, getMyApplications, updateApplicationStatus };
