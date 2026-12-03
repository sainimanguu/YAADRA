import { canAccessPatient, canUsePatientRoute } from '../services/authSecurity.js';

export function authorizePatientRoutes(req, res, next) {
  if (!canUsePatientRoute(req.authUser, req.method, req.path, req.body)) {
    return res.status(403).json({ error: 'Your account does not have permission to perform this action.', code: 'ACCESS_DENIED' });
  }
  next();
}

export function authorizeAIInsightsPatient(req, res, next) {
  const user = req.authUser;
  if (!['caregiver', 'admin'].includes(user?.role) || !canAccessPatient(user, req.params.patientId)) {
    return res.status(403).json({ error: 'You do not have access to these patient insights.', code: 'ACCESS_DENIED' });
  }
  next();
}
