import test from 'node:test';
import assert from 'node:assert/strict';
import AIInsight from '../server/models/AIInsight.js';
import DailyTask from '../server/models/DailyTask.js';
import { updateRecommendationStatus } from '../server/services/aiInsightsService.js';

test('caregiver acceptance saves status and creates a patient-scoped playable activity once', async () => {
  const originalFindInsight = AIInsight.findOne;
  const originalFindTask = DailyTask.findOne;
  const originalCreateTask = DailyTask.create;
  let assignedTask = null;
  let saveCount = 0;
  const recommendation = {
    _id: 'recommendation-1', targetType: 'game', targetId: 'basket', targetName: 'Basket Game',
    recommendationType: 'practice', action: 'Offer a short activity.', status: 'pending'
  };
  const insight = {
    recommendations: { id: (id) => id === recommendation._id ? recommendation : null },
    save: async () => { saveCount += 1; }
  };
  AIInsight.findOne = async () => insight;
  DailyTask.findOne = async ({ patientId, sourceAIRecommendationId }) => {
    assert.equal(patientId, 'patient-1');
    assert.equal(sourceAIRecommendationId, recommendation._id);
    return assignedTask;
  };
  DailyTask.create = async (payload) => {
    assignedTask = { ...payload, _id: 'task-1' };
    return assignedTask;
  };
  try {
    const first = await updateRecommendationStatus({ patientId: 'patient-1', insightId: 'insight-1', recommendationId: recommendation._id, status: 'accepted' });
    assert.equal(recommendation.status, 'accepted');
    assert.equal(first.assignedTask.recommendedGameId, 'basket');
    assert.equal(first.assignedTask.completed, false);
    const second = await updateRecommendationStatus({ patientId: 'patient-1', insightId: 'insight-1', recommendationId: recommendation._id, status: 'accepted' });
    assert.equal(second.assignedTask._id, 'task-1');
    assert.equal(saveCount, 2);
  } finally {
    AIInsight.findOne = originalFindInsight;
    DailyTask.findOne = originalFindTask;
    DailyTask.create = originalCreateTask;
  }
});

test('invalid recommendation review actions are rejected', async () => {
  await assert.rejects(
    updateRecommendationStatus({ patientId: 'patient-1', insightId: 'insight-1', recommendationId: 'recommendation-1', status: 'auto_assign' }),
    /accept, reject, or dismiss/i
  );
});
