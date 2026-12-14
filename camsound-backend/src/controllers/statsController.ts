import { Request, Response } from 'express';
import Song from '../models/Song';
import Artist from '../models/Artist';
import Follow from '../models/Follow';
import User from '../models/User';
import Payment from '../models/Payment';
import ListeningHistory from '../models/ListeningHistory';
import UserLike from '../models/UserLike';

export const getGlobalStats = async (req: Request, res: Response) => {
    try {
        if (req.user?.type !== 'admin') return res.status(403).json({ success: false, message: 'Forbidden' });

        const [totalUsers, totalArtists, totalSongs] = await Promise.all([
            User.countDocuments(),
            Artist.countDocuments(),
            Song.countDocuments(),
        ]);

        const revenueResult = await Payment.aggregate([
            { $match: { status: 'completed' } },
            { $group: { _id: null, total: { $sum: '$amount' } } },
        ]);
        const totalRevenue = revenueResult[0]?.total || 0;

        const songAggr = await Song.aggregate([
            { $group: { _id: null, plays: { $sum: '$plays' }, likes: { $sum: '$likes' }, downloads: { $sum: '$downloads' } } },
        ]);
        const analytics = songAggr[0] || { plays: 0, likes: 0, downloads: 0 };

        // User growth by month (current year)
        const now = new Date();
        const userGrowth = await User.aggregate([
            { $match: { createdAt: { $gte: new Date(now.getFullYear(), 0, 1) } } },
            { $group: { _id: { $month: '$createdAt' }, count: { $sum: 1 } } },
            { $sort: { '_id': 1 } },
        ]);
        const growthByMonth = Array.from({ length: 12 }, (_, i) => {
            const found = userGrowth.find((g: any) => g._id === i + 1);
            return found ? found.count : 0;
        });

        // Genre distribution
        const genreDist = await Artist.aggregate([
            { $match: { genre: { $nin: [null, ''] } } },
            { $group: { _id: '$genre', count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 6 },
        ]);

        res.json({
            success: true,
            data: {
                totalUsers, totalArtists, totalSongs, totalRevenue,
                analytics,
                userGrowth: growthByMonth,
                userGrowthLabels: ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],
                genreDistribution: genreDist.map((g: any) => ({ label: g._id, count: g.count })),
            },
        });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
};

export const getArtistStats = async (req: Request, res: Response) => {
    try {
        const artist = await Artist.findOne({ userId: req.user?.id });
        if (!artist) return res.status(404).json({ success: false, message: 'Artist profile not found' });

        const requestedDays = Number(req.query.days);
        const periodDays = [7, 30, 90].includes(requestedDays) ? requestedDays : 30;
        const periodStart = new Date();
        periodStart.setUTCHours(0, 0, 0, 0);
        periodStart.setUTCDate(periodStart.getUTCDate() - (periodDays - 1));

        const songs = await Song.find({ artistId: artist._id });
        const totalPlays = songs.reduce((s, song) => s + song.plays, 0);
        const totalLikes = songs.reduce((s, song) => s + song.likes, 0);
        const totalDownloads = songs.reduce((s, song) => s + song.downloads, 0);

        // Top 5 songs by plays
        const topSongs = await Song.find({ artistId: artist._id }).sort({ plays: -1 }).limit(5).select('title plays likes downloads coverArt filePath duration genre artistId status moderationStatus');

        const songIds = songs.map(s => s._id);
        const playTrend = await ListeningHistory.aggregate([
            { $match: { songId: { $in: songIds }, playedAt: { $gte: periodStart } } },
            { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$playedAt' } }, count: { $sum: 1 } } },
            { $sort: { '_id': 1 } },
        ]);

        const periodMatch = { songId: { $in: songIds }, playedAt: { $gte: periodStart } };
        const periodTopSongs = await ListeningHistory.aggregate([
            { $match: periodMatch },
            { $group: { _id: '$songId', plays: { $sum: 1 } } },
            { $sort: { plays: -1 } },
            { $limit: 5 },
            { $lookup: { from: Song.collection.name, localField: '_id', foreignField: '_id', as: 'song' } },
            { $unwind: '$song' },
            { $project: { _id: '$song._id', title: '$song.title', genre: '$song.genre', plays: 1 } },
        ]);

        const followerMatch = [
            { $match: { artistId: artist._id } },
            { $lookup: { from: User.collection.name, localField: 'userId', foreignField: '_id', as: 'user' } },
            { $unwind: '$user' },
            { $match: { 'user.type': 'fan' } },
        ];
        const topSupporters = await Follow.aggregate([
            ...followerMatch,
            { $sort: { createdAt: -1 } },
            { $limit: 5 },
            { $project: { _id: 0, userId: '$user._id', name: '$user.name', avatar: '$user.avatar', followedAt: '$createdAt' } },
        ]);
        const audienceByCountry = await Follow.aggregate([
            ...followerMatch,
            { $match: { 'user.country': { $type: 'string', $ne: '' } } },
            { $group: { _id: '$user.country', followers: { $sum: 1 } } },
            { $sort: { followers: -1 } },
            { $limit: 8 },
            { $project: { _id: 0, country: '$_id', followers: 1 } },
        ]);

        res.json({
            success: true,
            data: {
                periodDays,
                totalSongs: songs.length,
                totalPlays, totalLikes, totalDownloads,
                followers: artist.followers,
                topSongs,
                playTrend,
                periodTopSongs,
                topSupporters,
                audienceByCountry,
            },
        });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
};

export const getFanStats = async (req: Request, res: Response) => {
    try {
        // Get fan's listening history and likes statistics
        const userId = req.user?.id;
        if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

        // Total listens (listening history count)
        const totalListens = await ListeningHistory.countDocuments({ userId });

        // Total likes
        const totalLikes = await UserLike.countDocuments({ userId });

        // Calculate total hours listened
        // Get all songs listened to and sum their durations (assuming duration is in "mm:ss" format)
        const listeningData = await ListeningHistory.find({ userId }).populate('songId', 'duration');
        let totalMinutes = 0;
        listeningData.forEach((entry: any) => {
            if (entry.songId && entry.songId.duration) {
                const [mins, secs] = entry.songId.duration.split(':').map(Number);
                totalMinutes += mins || 0;
                totalMinutes += (secs || 0) / 60;
            }
        });
        const totalHours = Math.round((totalMinutes / 60) * 10) / 10; // Round to 1 decimal

        // Recently played songs (top 5)
        const recentlyPlayed = await ListeningHistory.find({ userId })
            .populate('songId', 'title artist coverArt plays')
            .sort({ playedAt: -1 })
            .limit(5);

        res.json({
            success: true,
            data: {
                totalListens,
                totalLikes,
                totalHours,
                recentlyPlayed: recentlyPlayed.map(h => h.songId),
            },
        });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
};
