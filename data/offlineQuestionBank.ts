import { Question, Subject } from '../types';

export const OFFLINE_QUESTION_BANK: Partial<Record<Subject, Question[]>> = {
  History: [
    { id:'offline-history-1', question:'Who founded the Maurya Empire?', options:['Ashoka','Chandragupta Maurya','Harsha','Samudragupta'], correctAnswer:1, rationale:'Chandragupta Maurya founded the Maurya Empire around 322 BCE.', level:'Class 10' },
    { id:'offline-history-2', question:'The Revolt of 1857 began at which place?', options:['Delhi','Meerut','Kanpur','Lucknow'], correctAnswer:1, rationale:'The uprising began at Meerut on 10 May 1857.', level:'Class 10' }
  ],
  Geography: [
    { id:'offline-geography-1', question:'Which soil is ideal for growing cotton?', options:['Alluvial soil','Black soil','Laterite soil','Arid soil'], correctAnswer:1, rationale:'Black soil has high moisture retention and is well suited to cotton.', level:'Class 10' },
    { id:'offline-geography-2', question:'Which is the longest river of India?', options:['Ganga','Yamuna','Narmada','Godavari'], correctAnswer:0, rationale:'The Ganga is generally identified as India’s longest river system.', level:'Class 10' }
  ],
  Economics: [
    { id:'offline-economics-1', question:'Which sector includes agriculture and fishing?', options:['Primary','Secondary','Tertiary','Quaternary'], correctAnswer:0, rationale:'The primary sector uses natural resources directly.', level:'Class 10' },
    { id:'offline-economics-2', question:'What does GDP measure?', options:['Population only','Total value of final goods and services produced','Exports only','Government spending only'], correctAnswer:1, rationale:'GDP measures the value of final goods and services produced within an economy during a period.', level:'Class 10' }
  ],
  'Political Science': [
    { id:'offline-polity-1', question:'Which level of government is closest to citizens?', options:['Union','State','Local','International'], correctAnswer:2, rationale:'Local government operates at the village, town and city level.', level:'Class 10' },
    { id:'offline-polity-2', question:'India is described by the Constitution as a ______.', options:['Monarchy','Sovereign Socialist Secular Democratic Republic','Military state','Theocracy'], correctAnswer:1, rationale:'The Preamble uses this description of the Indian Republic.', level:'Class 10' }
  ],
  Mathematics: [
    { id:'offline-math-1', question:'What is the value of 2² + 3²?', options:['10','11','12','13'], correctAnswer:3, rationale:'4 + 9 = 13.', level:'Class 10' },
    { id:'offline-math-2', question:'Which pair are the roots of x² - 5x + 6?', options:['1,6','2,3','-2,-3','3,4'], correctAnswer:1, rationale:'x² - 5x + 6 = (x-2)(x-3).', level:'Class 10' }
  ],
  Physics: [
    { id:'offline-physics-1', question:'What is the SI unit of electric current?', options:['Volt','Ohm','Ampere','Watt'], correctAnswer:2, rationale:'Electric current is measured in amperes (A).', level:'Class 10' },
    { id:'offline-physics-2', question:'Which lens is used to correct myopia?', options:['Convex','Concave','Cylindrical only','Plane glass'], correctAnswer:1, rationale:'A concave lens diverges light rays and corrects myopia.', level:'Class 10' }
  ],
  Chemistry: [
    { id:'offline-chemistry-1', question:'What is the pH of a neutral solution at 25°C?', options:['0','5','7','14'], correctAnswer:2, rationale:'A neutral aqueous solution has pH 7 at 25°C.', level:'Class 10' },
    { id:'offline-chemistry-2', question:'Which gas is released when an acid reacts with a metal carbonate?', options:['Oxygen','Hydrogen','Carbon dioxide','Nitrogen'], correctAnswer:2, rationale:'Acid + metal carbonate produces salt, water and carbon dioxide.', level:'Class 10' }
  ],
  Biology: [
    { id:'offline-biology-1', question:'Which organelle is known as the powerhouse of the cell?', options:['Nucleus','Mitochondrion','Ribosome','Vacuole'], correctAnswer:1, rationale:'Mitochondria produce much of the cell’s ATP.', level:'Class 10' },
    { id:'offline-biology-2', question:'What is the basic unit of heredity?', options:['Cell','Tissue','Gene','Organ'], correctAnswer:2, rationale:'A gene is a functional unit of heredity.', level:'Class 10' }
  ],
  English: [
    { id:'offline-english-1', question:'Which word is a synonym of “rapid”?', options:['Slow','Quick','Weak','Late'], correctAnswer:1, rationale:'Quick means fast or rapid.', level:'Class 10' },
    { id:'offline-english-2', question:'Which part of speech is “beautiful” in “a beautiful flower”?', options:['Noun','Verb','Adjective','Adverb'], correctAnswer:2, rationale:'Beautiful describes the noun flower, so it is an adjective.', level:'Class 10' }
  ],
  Hindi: [
    { id:'offline-hindi-1', question:'“सुंदर” शब्द किस प्रकार का विशेषण है?', options:['गुणवाचक','संख्यावाचक','परिमाणवाचक','सार्वनामिक'], correctAnswer:0, rationale:'“सुंदर” किसी वस्तु के गुण को बताता है, इसलिए यह गुणवाचक विशेषण है.', level:'Class 10' },
    { id:'offline-hindi-2', question:'“विद्यालय” का सही संधि-विच्छेद क्या है?', options:['विद्या + आलय','विद् + यालय','विधा + आलय','विद्या + लय'], correctAnswer:0, rationale:'विद्यालय = विद्या + आलय.', level:'Class 10' }
  ],
  'Computer Science': [
    { id:'offline-cs-1', question:'Which language is primarily used to structure web pages?', options:['HTML','SQL','Python','C'], correctAnswer:0, rationale:'HTML defines the structure and content of web pages.', level:'Class 10' },
    { id:'offline-cs-2', question:'Which data structure follows FIFO?', options:['Stack','Queue','Tree','Graph'], correctAnswer:1, rationale:'A queue follows First In, First Out.', level:'Class 10' }
  ],
  'General Knowledge': [
    { id:'offline-gk-1', question:'What is the capital of India?', options:['Mumbai','New Delhi','Kolkata','Chennai'], correctAnswer:1, rationale:'New Delhi is the capital of India.', level:'General Learner' },
    { id:'offline-gk-2', question:'Which planet is known as the Red Planet?', options:['Venus','Mars','Jupiter','Mercury'], correctAnswer:1, rationale:'Iron minerals on Mars give its surface a reddish appearance.', level:'General Learner' }
  ],
  Reasoning: [
    { id:'offline-reasoning-1', question:'Find the next number: 2, 4, 8, 16, ?', options:['20','24','30','32'], correctAnswer:3, rationale:'Each term is multiplied by 2.', level:'General Learner' },
    { id:'offline-reasoning-2', question:'If CAT is coded as DBU, how is DOG coded?', options:['EPH','EOG','DPH','FQI'], correctAnswer:0, rationale:'Each letter is shifted one position forward: D→E, O→P, G→H.', level:'General Learner' }
  ],
  Pedagogy: [
    { id:'offline-pedagogy-1', question:'Which approach emphasizes learning by doing?', options:['Experiential learning','Rote copying','Silent reading only','Punishment'], correctAnswer:0, rationale:'Experiential learning uses direct experience and reflection.', level:'B.Ed' },
    { id:'offline-pedagogy-2', question:'Formative assessment is mainly used to:', options:['Rank students only','Improve learning during instruction','Replace teaching','Issue final certificates'], correctAnswer:1, rationale:'Formative assessment provides feedback during the learning process.', level:'B.Ed' }
  ],
  Sociology: [
    { id:'offline-sociology-1', question:'Who wrote “The Division of Labour in Society”?', options:['Karl Marx','Emile Durkheim','Max Weber','Auguste Comte'], correctAnswer:1, rationale:'Emile Durkheim published the work in 1893.', level:'B.A' },
    { id:'offline-sociology-2', question:'Socialization is the process through which people:', options:['Learn social norms and roles','Stop communicating','Avoid culture','Only study economics'], correctAnswer:0, rationale:'Socialization helps people learn the norms, values and roles of their society.', level:'B.A' }
  ],
  Psychology: [
    { id:'offline-psychology-1', question:'Which term refers to the ability to store and retrieve information?', options:['Memory','Perception','Motivation','Emotion'], correctAnswer:0, rationale:'Memory involves encoding, storing and retrieving information.', level:'General Learner' },
    { id:'offline-psychology-2', question:'Learning through consequences is associated with:', options:['Operant conditioning','Dream analysis','Gestalt closure','Introspection only'], correctAnswer:0, rationale:'Operant conditioning explains how consequences influence behavior.', level:'General Learner' }
  ]
};