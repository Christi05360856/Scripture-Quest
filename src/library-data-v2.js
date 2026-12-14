/**
 * Sample catalogue for the Library frontend. Nothing here is saved or ranked:
 * every shelf is a hand-written list. Real books need verified rights first.
 * "Demo Author" entries are placeholders, not real people or books.
 */
const book = (id, title, author, origin, categories, tone, about) => ({ id, title, author, origin, categories, tone, about });

export const BOOKS = [
  book('pilgrim', 'The Pilgrim’s Progress', 'John Bunyan', 'intl', ['Christian Literature', 'Faith'], 0, 'An allegory of one traveller’s journey from the City of Destruction to the Celestial City.'),
  book('presence', 'The Practice of the Presence of God', 'Brother Lawrence', 'intl', ['Prayer', 'Christian living'], 1, 'Short conversations and letters on living with God in ordinary work.'),
  book('humility', 'Humility', 'Andrew Murray', 'intl', ['Spiritual Growth'], 2, 'A reflection on humility as the root of the Christian life.'),
  book('prayer', 'With Christ in the School of Prayer', 'Andrew Murray', 'intl', ['Prayer'], 3, 'Lessons on prayer drawn from the teaching of Jesus.'),
  book('grace', 'All of Grace', 'Charles Spurgeon', 'intl', ['Salvation', 'Faith'], 4, 'A warm, plain explanation of salvation by grace.'),
  book('confessions', 'Confessions', 'Augustine', 'intl', ['Autobiography', 'Theology'], 5, 'Augustine’s prayerful account of his search and conversion.'),
  book('steps', 'In His Steps', 'Charles Sheldon', 'intl', ['Christian Literature', 'Discipleship'], 1, 'A novel about a town that asks what Jesus would do.'),
  book('orthodoxy', 'Orthodoxy', 'G. K. Chesterton', 'intl', ['Apologetics', 'Theology'], 0, 'A lively defence of the Christian faith.'),
  book('harmattan', 'Lamp in the Harmattan', 'Demo Author A', 'ng', ['Christian Literature', 'Purpose'], 4, 'Sample novel: a young teacher holds on to faith through a difficult season.'),
  book('courtship', 'Courting With Purpose', 'Demo Author B', 'ng', ['Relationships', 'Marriage'], 2, 'Sample guide to friendship, courtship and wise choices.'),
  book('hands', 'Build With Clean Hands', 'Demo Author C', 'ng', ['Leadership', 'Finance'], 3, 'Sample book on enterprise, integrity and stewardship.'),
  book('songs', 'Songs at Dawn', 'Demo Author D', 'ng', ['Poetry'], 5, 'Sample collection of short devotional poems.')
];

const pick = (...ids) => ids.map((id) => BOOKS.find((b) => b.id === id));

export const bookOfWeek = BOOKS[0];
export const continueReading = [{ ...pick('presence')[0], progress: 42 }, { ...pick('harmattan')[0], progress: 8 }];
export const SHELVES = [
  { title: 'Editor’s Picks', books: pick('humility', 'grace', 'harmattan', 'confessions') },
  { title: 'Trending Books', books: pick('steps', 'courtship', 'prayer', 'orthodoxy') },
  { title: 'Recommended for You', books: pick('prayer', 'presence', 'hands', 'humility') },
  { title: 'Recently Added', books: pick('songs', 'hands', 'courtship', 'orthodoxy') },
  { title: 'Nigerian Authors', note: 'Sample entries', books: BOOKS.filter((b) => b.origin === 'ng') },
  { title: 'International Authors', books: BOOKS.filter((b) => b.origin === 'intl') }
];
/* ---------------------------------------------------------------- Discover + details */
export const CATEGORIES = [
  { name: 'Faith & Spiritual Growth', icon: '🌱', topics: ['Faith', 'Salvation', 'Commitment', 'Holiness', 'Spiritual Growth', 'Purpose', 'Christian living', 'Discipleship'] },
  { name: 'Prayer & Holy Spirit', icon: '🙏', topics: ['Prayer', 'Fasting', 'Holy Spirit', 'Worship', 'Spiritual gifts', 'Intimacy with God'] },
  { name: 'Relationships & Family', icon: '💞', topics: ['Relationships', 'Marriage', 'Love', 'Heartbreak', 'Friendship', 'Courtship', 'Family', 'Parenting'] },
  { name: 'Personal Development', icon: '🧭', topics: ['Self-growth', 'Character', 'Leadership', 'Discipline', 'Productivity', 'Entrepreneurship'] },
  { name: 'Christian Finance', icon: '🪙', topics: ['Finance', 'Stewardship'] },
  { name: 'Christian Literature', icon: '🖋️', topics: ['Christian Literature', 'Poetry', 'Short stories', 'Biography', 'Autobiography', 'Testimonies'] },
  { name: 'Theology & Bible Study', icon: '📜', topics: ['Theology', 'Apologetics', 'Bible interpretation', 'Church history', 'Philosophy'] }
];

export const COLLECTIONS = [
  { name: 'Start your prayer life', ids: ['prayer', 'presence'] },
  { name: 'Classics to read once', ids: ['pilgrim', 'confessions', 'humility', 'orthodoxy'] },
  { name: 'Nigerian voices (sample)', ids: ['harmattan', 'courtship', 'hands', 'songs'] }
];

const PUBLISHED = { pilgrim: '1678', presence: '1692', humility: '1895', prayer: '1885', grace: '1886', confessions: 'c. 400', steps: '1896', orthodoxy: '1908' };
const BIOS = {
  'John Bunyan': 'English preacher and writer who spent years in prison for preaching.',
  'Brother Lawrence': 'A 17th-century French lay brother who served in a monastery kitchen.',
  'Andrew Murray': 'South African pastor and writer on prayer and holiness.',
  'Charles Spurgeon': 'Nineteenth-century English Baptist preacher.',
  Augustine: 'Bishop of Hippo in North Africa and an influential early theologian.',
  'Charles Sheldon': 'American minister and novelist.',
  'G. K. Chesterton': 'English writer, journalist and Christian apologist.'
};
export const details = (b) => ({
  published: PUBLISHED[b.id] || 'Not available',
  bio: BIOS[b.author] || 'Placeholder author. A real biography will appear here.'
});