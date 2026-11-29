/**
 * Intelligent Topic-Relevant News Image Matcher
 * Maps news headlines, categories and content keywords to authentic, verified high-resolution imagery.
 */

interface TopicImageGroup {
  keywords: string[];
  images: string[];
}

const TOPIC_IMAGE_REGISTRY: TopicImageGroup[] = [
  // 1. Space & Astronomy (ISRO, NASA, Chandrayaan, Satellites)
  {
    keywords: ['isro', 'nasa', 'chandrayaan', 'gaganyaan', 'space', 'satellite', 'rocket', 'launch', 'mars', 'moon', 'orbit', 'telescope', 'astronomy', 'cosmos'],
    images: [
      'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1200&q=85', // Earth orbit & satellite
      'https://images.unsplash.com/photo-1517976487502-8f77341e8c45?auto=format&fit=crop&w=1200&q=85', // Rocket ascending into sky
      'https://images.unsplash.com/photo-1614728894747-a83421e2b9c9?auto=format&fit=crop&w=1200&q=85', // Deep space lunar surface
      'https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?auto=format&fit=crop&w=1200&q=85', // Starfield telescope view
    ]
  },
  // 2. Artificial Intelligence, Robotics & Deep Tech
  {
    keywords: ['ai', 'artificial intelligence', 'gemini', 'gpt', 'deep learning', 'neural', 'robot', 'robotics', 'automation', 'quantum', 'semiconductor', 'chip', 'cyber', 'algorithm'],
    images: [
      'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=85', // Neural network AI visual
      'https://images.unsplash.com/photo-1485827404703-89b55fcc595e?auto=format&fit=crop&w=1200&q=85', // Humanoid AI technology robot
      'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=1200&q=85', // Digital cyber security data matrix
      'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=1200&q=85', // High tech hardware glowing circuit
    ]
  },
  // 3. Indian National Governance, Parliament, Public Policy
  {
    keywords: ['india', 'national', 'parliament', 'cabinet', 'pib', 'delhi', 'policy', 'minister', 'scheme', 'government', 'governance', 'constitution', 'court', 'supreme court', 'infrastructure'],
    images: [
      'https://images.unsplash.com/photo-1532375810709-75b1da00537c?auto=format&fit=crop&w=1200&q=85', // India Gate monument New Delhi
      'https://images.unsplash.com/photo-1587474260584-136574528ed5?auto=format&fit=crop&w=1200&q=85', // Historic democratic Indian architecture
      'https://images.unsplash.com/photo-1590856029826-c7a73142bbf1?auto=format&fit=crop&w=1200&q=85', // Modern high-speed train infrastructure
      'https://images.unsplash.com/photo-1524492412937-b28074a5d7da?auto=format&fit=crop&w=1200&q=85', // Taj & Indian cultural heritage
    ]
  },
  // 4. Economy, Finance, RBI, Markets & Banking
  {
    keywords: ['economy', 'rbi', 'bank', 'banking', 'gdp', 'inflation', 'rupee', 'stock', 'market', 'sensex', 'nifty', 'budget', 'finance', 'fiscal', 'tax', 'investment', 'trade'],
    images: [
      'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&w=1200&q=85', // Stock exchange dynamic financial charts
      'https://images.unsplash.com/photo-1559526324-4b87b5e36e44?auto=format&fit=crop&w=1200&q=85', // Financial analysis and investment calculator
      'https://images.unsplash.com/photo-1526304640581-d334cdbbf45e?auto=format&fit=crop&w=1200&q=85', // Global currency and banking exchange
      'https://images.unsplash.com/photo-1590283603385-17ffb3a7f29f?auto=format&fit=crop&w=1200&q=85', // High-tech financial trading screen
    ]
  },
  // 5. Competitive Exams, Education, Students & Universities
  {
    keywords: ['exam', 'upsc', 'jee', 'neet', 'cbse', 'student', 'education', 'university', 'college', 'scholarship', 'school', 'syllabus', 'curriculum', 'study', 'academic', 'lecture'],
    images: [
      'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=1200&q=85', // University students working together
      'https://images.unsplash.com/photo-1434030216411-0b793f4b4173?auto=format&fit=crop&w=1200&q=85', // Student desk with notes and exam prep
      'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1200&q=85', // University campus graduation & scholars
      'https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=1200&q=85', // Classroom learning environment
    ]
  },
  // 6. Science, Laboratory, Biology & Medical Health
  {
    keywords: ['science', 'health', 'medical', 'medicine', 'doctor', 'hospital', 'vaccine', 'virus', 'biotech', 'dna', 'genetics', 'cancer', 'research', 'lab', 'laboratory'],
    images: [
      'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=1200&q=85', // Medical doctor with modern healthcare technology
      'https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=1200&q=85', // Scientific laboratory research glassware
      'https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?auto=format&fit=crop&w=1200&q=85', // Healthcare vaccine and clinical research
      'https://images.unsplash.com/photo-1530497610245-94d3c16cda28?auto=format&fit=crop&w=1200&q=85', // Microscopic biological cellular structure
    ]
  },
  // 7. Sports, Athletics, Olympics, Cricket & Championships
  {
    keywords: ['sport', 'sports', 'cricket', 'olympics', 'football', 'fifa', 'icc', 'badminton', 'tennis', 'athletics', 'championship', 'medal', 'tournament', 'match', 'athlete'],
    images: [
      'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1200&q=85', // Running track stadium athletics
      'https://images.unsplash.com/photo-1531415074868-83633dd5e457?auto=format&fit=crop&w=1200&q=85', // Cricket ball and sporting field
      'https://images.unsplash.com/photo-1508098682722-e99c43a406b2?auto=format&fit=crop&w=1200&q=85', // Stadium floodlights & championship
      'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1200&q=85', // Team sports celebrating victory
    ]
  },
  // 8. International, Global Affairs & Geopolitics
  {
    keywords: ['international', 'world', 'global', 'summit', 'un', 'treaty', 'diplomacy', 'foreign', 'bilateral', 'g20', 'climate', 'nato', 'embassy', 'peace'],
    images: [
      'https://images.unsplash.com/photo-1541872703-74c5e44368f9?auto=format&fit=crop&w=1200&q=85', // Global summit conference hall
      'https://images.unsplash.com/photo-1526778548025-fa2f459cd5c1?auto=format&fit=crop&w=1200&q=85', // World map connecting nations
      'https://images.unsplash.com/photo-1529107386315-e1a2ed48a620?auto=format&fit=crop&w=1200&q=85', // Global diplomacy & international cooperation
      'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1200&q=85', // Connected global planet
    ]
  }
];

// Fallback images strictly per category
const CATEGORY_DEFAULT_IMAGES: Record<string, string> = {
  National: 'https://images.unsplash.com/photo-1532375810709-75b1da00537c?auto=format&fit=crop&w=1200&q=85',
  Technology: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=85',
  Economy: 'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&w=1200&q=85',
  Health: 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=1200&q=85',
  Sports: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1200&q=85',
  Politics: 'https://images.unsplash.com/photo-1587474260584-136574528ed5?auto=format&fit=crop&w=1200&q=85',
  International: 'https://images.unsplash.com/photo-1541872703-74c5e44368f9?auto=format&fit=crop&w=1200&q=85',
  Education: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=1200&q=85',
};

/**
 * Resolves a highly relevant, authentic image URL based on title, category and summary
 */
export function getRelevantNewsImage(
  title: string = '',
  category: string = 'Technology',
  summary: string = '',
  seedIndex: number = 0
): string {
  const combinedText = `${title} ${summary}`.toLowerCase();

  // Search through all keyword groups for the best match
  for (const group of TOPIC_IMAGE_REGISTRY) {
    const hasMatch = group.keywords.some(kw => combinedText.includes(kw));
    if (hasMatch && group.images.length > 0) {
      const idx = Math.abs(seedIndex) % group.images.length;
      return group.images[idx];
    }
  }

  // Fallback to specific category default
  if (CATEGORY_DEFAULT_IMAGES[category]) {
    return CATEGORY_DEFAULT_IMAGES[category];
  }

  // Universal high-yield educational image
  return 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=1200&q=85';
}
