// Everything the site says lives here. Stops with a "card" are career stops and appear on the timeline.
// Stops without one are scenery. "joins" merges a stretch of road into the next stop. A "draft" line shows as a dashed note until it is replaced.
const STORY = {
  name: 'Jackson Horan',
  role: 'Computer science at Loyola University Chicago, class of 2027',
  email: 'jhoran1@luc.edu',
  linkedin: 'https://www.linkedin.com/in/jacksonhoran',
  stops: [
    { id: 'boston', t: 'Boston', short: 'Profile', sky: ['#ffd05c', '#fff1cd'], ink: '#17365c', card: { h: 'Jackson Horan', sub: 'Computer science student, Loyola University Chicago', p: 'From Massachusetts, now in Chicago. I write code, build projects and lead teams that finish on time.', stats: [['3.9', 'GPA'], ['May 2027', 'graduation']] } },
    { id: 'fenway', t: '', sky: ['#7fd0f2', '#e2f6ff'], ink: '#17427a' },
    { id: 'foreman', t: 'Medway', short: 'Foreman', sky: ['#8fd3e8', '#eaf8ea'], ink: '#1b5345', card: { h: 'Foreman', sub: 'M.J. Coakley Landscape, Medway, MA', when: 'May 2024 to August 2025', p: 'Ran crews of 3 to 6 people on customer projects. Helped onboard six new employees and planned a three-week grace period for new hires.', stats: [['94%', 'of projects on time'], ['30+', 'projects a season'], ['84', 'straight workdays with no injuries']] } },
    { id: 'washington', t: '', sky: ['#93b7f0', '#ebf2ff'], ink: '#2b3c7d' },
    { id: 'beach', t: '', sky: ['#8fdcea', '#fdf6dc'], ink: '#1b5f73' },
    { id: 'west', t: 'Heading west', sky: ['#ffd98c', '#fff6dc'], ink: '#7a4310' },
    { id: 'chicago', joins: 'loyola', sky: ['#83c9f2', '#e8f6ff'], ink: '#7a1232' },
    { id: 'loyola', t: 'Loyola Chicago', short: 'Education', sky: ['#8fd0f0', '#f3f8ee'], ink: '#7a1232', card: { h: 'B.S. in Computer Science', sub: 'Loyola University Chicago', when: 'Expected May 2027', p: 'Coursework in data structures and algorithms, object-oriented programming, discrete structures, probability and statistics, and calculus.', stats: [['3.9', 'GPA out of 4.0']] } },
    { id: 'wall', t: 'The rock wall', short: 'Route setter', sky: ['#a7dcd8', '#f2fbea'], ink: '#14525a', card: { h: 'Route setter and attendant', sub: 'Halas Recreation Center, Chicago', when: 'August 2024 to present', p: 'Asked climbers what kept them off the top ropes and used the answers to help double usage from Spring to Fall 2025. Plan, build and test new routes with a team every week.', stats: [['100%', 'increase in top rope use'], ['100+', 'new routes a semester']] } },
    { id: 'golf', t: 'Leadership', short: 'Leadership', sky: ['#8ccff0', '#eefadf'], ink: '#1d5a3c', card: { h: 'Club Golf executive board', sub: 'Loyola University Chicago', when: 'January to December 2024', p: 'Helped manage the team and its budget all the way to the NCCGA championship at Pinehurst. Also a member of Alpha Kappa Psi, where I completed a seven-week professional development program.', stats: [['$10K+', 'budget'], ['8', 'competitive players']] } },
    { id: 'pennygate', t: 'Pennygate', short: 'Pennygate', sky: ['#a5dfc9', '#f3fbe9'], ink: '#14564a', card: { h: 'Pennygate', sub: 'Personal project', p: 'A project I designed and built. The full story is coming soon.' } },
    { id: 'intern', t: 'Internship', short: 'Internship', sky: ['#93d8e6', '#f3fbe8'], ink: '#0f5560', card: { h: 'Internship', sub: 'Details coming soon', draft: 'Add the company, title, dates and best result.' } },
    { id: 'skills', t: 'Skills', short: 'Skills', sky: ['#ffd76a', '#fff5d2'], ink: '#7a3410', card: { h: 'Skills', sub: 'What I work with', list: [['Languages', 'Python, Java, C and C++'], ['Data', 'yfinance, Excel, probability and statistics'], ['Tools', 'Git, VS Code, command line']] } },
    { id: 'air', t: 'Ready for takeoff', sky: ['#6fcbe6', '#dff7f1'], ink: '#0f4f7a' },
    { id: 'next', t: "What's next", short: "What's next", sky: ['#ffd9a0', '#fff8e2'], ink: '#7d2342', card: { h: "Let's talk", sub: 'Graduating May 2027', p: 'If you are building something and need someone who can code, do the math and lead a team, I would like to hear about it.', contact: 1 } }
  ],
  boards: [['Languages', ['Python', 'Java', 'C and C++'], '#2456c9'], ['Data', ['yfinance', 'Excel', 'Statistics'], '#c4362b'], ['Tools', ['Git', 'VS Code', 'Command line'], '#0f7a55']],
  resume: {
    education: [{ h: 'B.S. in Computer Science', o: 'Loyola University Chicago, College of Arts and Sciences', w: 'Expected May 2027', b: ['GPA 3.9 out of 4.0', 'Relevant coursework in the command line, object-oriented programming, data structures and algorithms, calculus I and II, discrete structures, and probability and statistics'] }],
    experience: [
      { h: 'Internship', o: 'Details to come', w: '', draft: 'Add the company, title, dates and two or three results.' },
      { h: 'Route setter and attendant', o: 'Rock Wall at Halas Recreation Center, Chicago, IL', w: 'August 2024 to present', b: ['Contributed to a 100% increase in top rope usage from Spring to Fall 2025 by gathering climber feedback on barriers, route variety and rental gear', 'Plan, build and test over 100 new routes per semester with a team of route setters', 'Manage the facility and keep it safe and welcoming for every skill level'] },
      { h: 'Foreman', o: 'M.J. Coakley Landscape, Medway, MA', w: 'May 2024 to August 2025', b: ['Managed daily operations for teams of 3 to 6, completing over 30 projects per season with a 94% on-time rate', 'Helped onboard 6 new employees and planned a 3-week grace period for new hires', 'Coordinated material deliveries with project managers and suppliers', 'Oversaw job sites for 84 consecutive workdays without a work-related injury'] }
    ],
    projects: [{ h: 'Pennygate', o: 'Personal project', w: '', b: ['Details coming soon'] }],
    leadership: [
      { h: 'Analyst and engineer', o: 'Quantitative Trading Club', w: 'September 2025 to present', b: ['Research stochastic processes, optimization, regression techniques and market microstructure to develop trading strategies', 'Give biweekly presentations on research and development progress'] },
      { h: 'Member', o: 'Alpha Kappa Psi, Gamma Iota chapter', w: 'September 2025 to present', b: ['Completed a 7-week professional development program in leadership, communication and public speaking'] },
      { h: 'Executive board member', o: 'Club Golf at Loyola University Chicago', w: 'January to December 2024', b: ['Helped manage a team of 8 competitive players and a budget of over $10,000, reaching the NCCGA championship at Pinehurst Resort'] }
    ],
    skills: ['Python', 'Java', 'C', 'C++', 'yfinance', 'Data structures and algorithms', 'Git', 'VS Code', 'Excel', 'Word'],
    interests: 'Cycling, golf, travel, rock climbing, cooking, vinyl and photography'
  }
};
