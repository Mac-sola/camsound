import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IPlaylist extends Document {
    userId: Types.ObjectId;
    name: string;
    description?: string;
    isPublic: boolean;
    coverColor: string;
    songs: Types.ObjectId[];
}

const PlaylistSchema = new Schema<IPlaylist>(
    {
        userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        name: { type: String, required: true, trim: true },
        description: { type: String, default: '' },
        isPublic: { type: Boolean, default: false },
        coverColor: { type: String, default: '#ff6530', match: /^#[0-9a-fA-F]{6}$/ },
        songs: [{ type: Schema.Types.ObjectId, ref: 'Song' }],
    },
    { timestamps: true }
);

PlaylistSchema.index({ userId: 1 });

const Playlist = mongoose.model<IPlaylist>('Playlist', PlaylistSchema);
export default Playlist;
