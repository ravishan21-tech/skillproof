const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const { flaskUrl } = require('../config/config');

/**
 * Send ZIP file to Flask AI service for analysis
 * @param {string} filePath - Path to the temporary ZIP file
 * @returns {Object} { skills, project_score }
 */
const analyzeProject = async (filePath) => {
  const form = new FormData();
  form.append('file', fs.createReadStream(filePath), {
    filename: 'project.zip',
    contentType: 'application/zip'
  });

  const { data } = await axios.post(`${flaskUrl}/analyze`, form, {
    headers: {
      ...form.getHeaders()
    },
    timeout: 60000, // 60s for large projects
    maxContentLength: Infinity,
    maxBodyLength: Infinity
  });

  return data;
};

/**
 * Check if Flask AI service is alive
 */
const checkHealth = async () => {
  const { data } = await axios.get(`${flaskUrl}/health`, { timeout: 5000 });
  return data;
};

module.exports = { analyzeProject, checkHealth };
