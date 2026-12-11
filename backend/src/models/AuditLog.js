import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema(
  {
    eventType: {
      type: String,
      required: [true, 'Event type is required'],
      trim: true,
      maxlength: [100, 'Event type cannot exceed 100 characters'],
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: false,
      index: true,
    },
    email: {
      type: String,
      trim: true,
      maxlength: [254, 'Email cannot exceed 254 characters'],
    },
    outcome: {
      type: String,
      required: [true, 'Outcome is required'],
      enum: ['success', 'failure'],
    },
    timestamp: {
      type: Date,
      default: Date.now,
      index: true,
    },
    ipAddress: {
      type: String,
      trim: true,
      maxlength: [45, 'IP address cannot exceed 45 characters'],
    },
    userAgent: {
      type: String,
      trim: true,
      maxlength: [500, 'User agent cannot exceed 500 characters'],
    },
    safeMetadata: {
      type: mongoose.Schema.Types.Mixed,
      required: false,
    },
  },
  { timestamps: false }
);

auditLogSchema.index({ timestamp: -1 });
auditLogSchema.index({ userId: 1, timestamp: -1 });
auditLogSchema.index({ eventType: 1, timestamp: -1 });

auditLogSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    eventType: this.eventType,
    userId: this.userId ? this.userId.toString() : null,
    email: this.email,
    outcome: this.outcome,
    timestamp: this.timestamp,
    safeMetadata: this.safeMetadata,
  };
};

const AuditLog = mongoose.model('AuditLog', auditLogSchema);

export default AuditLog;