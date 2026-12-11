import mongoose from 'mongoose';

const vaultFileSchema = new mongoose.Schema(
  {
    originalFilename: {
      type: String,
      required: [true, 'Original filename is required'],
      trim: true,
      maxlength: [255, 'Filename cannot exceed 255 characters'],
    },
    storedFilename: {
      type: String,
      required: [true, 'Stored filename is required'],
      unique: true,
    },
    mimeType: {
      type: String,
      required: [true, 'MIME type is required'],
      trim: true,
      default: 'application/octet-stream',
    },
    sha256Hash: {
      type: String,
      required: [true, 'SHA-256 hash is required'],
      trim: true,
    },
    size: {
      type: Number,
      required: [true, 'File size is required'],
      min: [1, 'File size must be at least 1 byte'],
    },
    iv: {
      type: String,
      required: [true, 'Initialization vector is required'],
    },
    authTag: {
      type: String,
      required: [true, 'Authentication tag is required'],
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'File owner is required'],
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

vaultFileSchema.methods.toPublicMetadata = function toPublicMetadata() {
  return {
    id: this._id.toString(),
    originalFilename: this.originalFilename,
    mimeType: this.mimeType,
    sha256Hash: this.sha256Hash,
    size: this.size,
    owner: this.owner.toString(),
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

const VaultFile = mongoose.model('VaultFile', vaultFileSchema);

export default VaultFile;
