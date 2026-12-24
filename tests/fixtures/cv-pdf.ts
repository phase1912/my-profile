/**
 * The approved CV's text, read from the canvas artboards `PDF-1`..`PDF-4` (page "CV as PDF")
 * line by line, grouped as the artboards show it: the reference for criterion 3 of
 * `docs/mvp/my-profile/plans/f3-cv-data.md`. Change it only when the approved CV changes.
 * The summary shows the years as the artboards were drawn (7, on 2026-12-23).
 */
export const PDF_CV = {
  name: 'BOHDAN RAZHYK',
  label: 'Full Stack Developer',
  contacts:
    'hello@gaurastudio.com · linkedin.com/in/bohdan-razhyk-0617b08b · github.com/phase1912 · gaurastudio.com',
  summary:
    'Full-Stack Developer with 7 years of experience building and maintaining business and enterprise-level applications. Skilled in back-end development with .NET (ASP.NET Core, Entity Framework Core) and Python, and front-end applications with React, Angular and AngularJS. Experienced with microservice architecture, cloud infrastructure (AWS, Azure, Google Cloud) and infrastructure as code. Builds AI-powered document processing: LLM pipelines with LangChain and LangGraph, and MCP servers for AI agents. Follows SOLID principles and design patterns. Communicative, responsible, and quick to adapt to new technologies.',
  skills: [
    ['Programming Languages', 'C#, TypeScript, JavaScript, Python'],
    [
      'Frameworks and Libraries',
      '.NET, ASP.NET Core, .NET Framework, ASP.NET MVC, Entity Framework Core, NHibernate, FastAPI, React, Redux, MobX, Angular, AngularJS, NgRx, RxJS, Kendo UI, Capacitor',
    ],
    ['AI', 'LLM document extraction, LangChain, LangGraph, Model Context Protocol (MCP)'],
    [
      'Cloud and DevOps',
      'AWS (S3, SQS, EC2, CloudWatch, CloudFormation), Azure (Queues, DevOps), Google Cloud, Docker, Docker Compose, Terraform, GitHub Actions',
    ],
    [
      'Tools',
      'Git, Rider, Visual Studio, VS Code, DBeaver, Azure Data Studio, SQL Server Management Studio, Fiddler, Webpack, Bitbucket',
    ],
    ['Markup and styling', 'HTML5, CSS3'],
    ['Databases', 'PostgreSQL, SQL Server, MySQL, Elasticsearch'],
  ],
  languages:
    'English - Upper-Intermediate, Ukrainian - Native, Russian - Native, Polish - Pre-Intermediate',
  jobs: [
    {
      employer: 'Independent developer · gaurastudio.com',
      position: 'Full Stack Developer',
      period: '08.2026 - Present',
      projects: [
        {
          title: 'Budget Planner (Budget Agent on Google Play)',
          technologies:
            '.NET 10, ASP.NET Core, C#, Python, FastAPI, React, TypeScript, MobX, PostgreSQL, Capacitor (iOS, Android), Google Cloud, Terraform, GitHub Actions',
          highlights: [
            'Designed and built a budgeting app from receipt photos for people and families, end to end and alone',
            'Receipt reading from photos, from text recognition to categorised budget lines',
            'Shared family budgets, plans, category limits and piggy banks',
            "An AI assistant that answers questions over the user's own spending",
            'Subscriptions and credit packs through Google Play Billing and App Store in-app purchases',
            'Moving the back end from Python to .NET screen by screen while the app stays live',
            'Published on Google Play; the iOS version is in App Store review',
          ],
        },
        {
          title: 'Life Planner',
          technologies: 'Python, FastAPI, .NET, React, TypeScript, MobX, PostgreSQL, Capacitor',
          highlights: [
            'A family planner: shared calendar, lists, documents and plans, with an AI assistant',
            'Shares accounts and families with Budget Planner through common packages',
          ],
        },
        {
          title: 'Accounts and platform',
          technologies: '.NET, Python, PostgreSQL, Google Cloud, Terraform, GitHub Actions',
          highlights: [
            'One sign-in service for all my apps: accounts, families and devices; being rewritten in .NET, security first',
            'One monorepo with shared Python and TypeScript packages; layered architecture enforced by linters and CI limits',
            'Infrastructure on Google Cloud, described in Terraform',
          ],
        },
      ],
      achievements:
        'took two products from idea to production alone — 1,786 commits and 391 pull requests since August 2026.',
    },
    {
      employer: 'AllVue',
      position: 'Full Stack Developer',
      period: '02.2025 - Present',
      summary: 'Platform: Everest — trading in 2025, credit since 2026',
      projects: [
        {
          title: 'Document-intelligence workflow (current)',
          technologies: '.NET, C#, event-driven processing',
          highlights: [
            'An extraction service processes incoming documents and notifies us; our workflow picks each one up',
            'Turns credit agreements, financial statements and compliance certificates into domain entities',
            'Maps financial statements onto existing front-office templates',
          ],
        },
        {
          title: 'MCP server for Everest',
          technologies: '.NET, C#, Model Context Protocol, Terraform',
          highlights: [
            'An MCP server in .NET that lets any MCP-capable AI agent (Claude, Copilot, Cursor) work with credit data in Everest',
            "Tools to read a credit's data, update it and push new records within credit agreements",
            'The user drops a document into the agent; it extracts the issue and assets and imports them into Everest',
          ],
        },
        {
          title: 'AI extraction of credit documents',
          technologies: '.NET, C#, Python, LangChain, LangGraph, React, TypeScript, Terraform',
          highlights: [
            'The user drops a credit agreement; the system creates the issue and its assets from it',
            'Every field is parsed with LLMs combined with deterministic rules',
            'Extended to financial statements, covenants and compliance certificates; amortization and spreads extracted for assets',
            'Tools in .NET, the AI agent in Python (LangGraph, LangChain), the front end in React',
            'Deployed with Terraform, every service with its own infrastructure as code',
          ],
        },
        {
          title: 'Financial Trading Platform',
          technologies:
            '.NET Framework 4.6, ASP.NET, .NET 8, C#, React, JavaScript, Kendo UI, AWS (S3, SQS, CloudFormation), Python, Azure DevOps',
          highlights: [
            'Trade and asset flows, strip trades included, in a platform combining a legacy on-premise monolith and cloud microservices',
            'Contributed to a multi-tenant Integration Service with modular architecture used across several teams',
            'Integrations with external trading systems for automated trade execution and data exchange',
            'Price Waterfall pipeline: automated ingestion of external pricing data (SFTP → AWS S3 → system import), updated daily',
            'Configured AWS infrastructure with CloudFormation and designed Azure DevOps pipelines',
          ],
        },
      ],
      achievements:
        "delivered large features to production across trading and credit — trading integrations, data pipelines, AI extraction of credit documents and an MCP server for AI agents; contributed to architectural decisions and the team's delivery capacity.",
    },
    {
      employer: 'Avanquest',
      position: 'Full Stack Developer',
      period: '08.2022 - 02.2025',
      projects: [
        {
          title: 'User Management for PDF Apps',
          technologies:
            '.NET 6, Angular, AngularJS, C#, TypeScript, Azure Queues, OpenID Connect, IdentityServer 4',
          highlights: [
            'Migrated key business logic from a legacy codebase to .NET Core microservices',
            'Replaced SQL stored procedures with C# on Entity Framework, with eager loading',
            'Integrated a third-party authentication client over OpenID Connect',
            'Kept the legacy system running during the move: bug fixes and feature parity',
            'Front-end features in Angular and AngularJS; task estimation and sprint planning',
          ],
        },
        {
          title: 'B2B Portal',
          technologies:
            'ASP.NET 6, SQL Server, Angular 17, C#, TypeScript, Azure Queues, OpenID Connect',
          highlights: [
            'Developed core back-end logic designed to integrate directly into the User Management platform',
            'Built key B2B features: batch operations (bulk user creation, assignment, import/export) and account delegation to administrators',
            'Integrated a payment system to support transactional operations within the portal',
            'Developed front-end components in Angular 17 in close alignment with the back-end services; estimated project phases and tickets',
          ],
        },
        {
          title: 'Dev Portal',
          technologies:
            'ASP.NET 8, SQL Server, Angular 18, C#, TypeScript, Azure Queues, OpenID Connect',
          highlights: [
            'Developed two microservices: one for back-end logic and one for the Angular-based front-end client',
            'Set up a new standalone IdentityServer 4 instance on .NET 8, fully decoupled from the main UM system',
            'Implemented third-party authentication with OpenID Connect providers: Google, Facebook, Microsoft and Apple',
            'Built login, registration and administrator management; licensing operations with external services over server-to-server auth',
          ],
        },
      ],
      achievements:
        'delivered production-ready apps by migrating legacy systems to microservices, integrating third-party authentication and implementing complex user and license management. Took ownership of key projects and ensured scalable, secure solutions using Angular and .NET.',
    },
    {
      employer: 'Itransition',
      position: 'Full Stack Developer',
      period: '08.2021 - 08.2022',
      projects: [
        {
          title: 'Finance Project',
          technologies: 'ASP.NET Core 5, PostgreSQL, React, MobX, C#, TypeScript, Azure',
          highlights: [
            'Fixed bugs and implemented new back-end and front-end features using .NET 5 and React',
            'Wrote unit tests to ensure code reliability and maintainability',
            'Participated in ticket estimation and sprint planning',
            'Collaborated with the team to deliver consistent improvements',
          ],
        },
        {
          title: 'Musician Project',
          technologies:
            'ASP.NET Core 6, MySQL, React, Redux, GraphQL, Elasticsearch, AWS Services (S3, SQS, EC2, CloudWatch), C#, TypeScript',
          highlights: [
            'Built several microservices to parse and process customer sales data from uploaded files',
            'Developed a React front end allowing users to upload store files to AWS S3 and see results and statistics',
            'Implemented back-end services that processed uploaded files, stored data in MySQL and Elasticsearch, and exposed it via APIs',
            'Designed asynchronous communication between services using AWS SQS for reliable data flow',
          ],
        },
      ],
      achievements:
        'started as a back-end developer fixing bugs, estimating tasks and writing tests on a finance platform. After strong performance, earned a promotion and moved to a more complex project, where I built scalable microservices and a React front end with AWS integration for efficient data processing and real-time analytics.',
    },
    {
      employer: 'Soft Expansion',
      position: 'Full Stack Developer',
      period: '12.2019 - 08.2021',
      projects: [
        {
          title: 'Mechanical Design Application',
          technologies: 'WinAPI, .NET Framework 4.5, C#, C++, Angular, JavaScript',
          highlights: [
            'Supported and enhanced a desktop application for mechanical design calculations',
            'Maintained calculation modules to ensure accuracy and efficiency',
            'Developed WPF automation tools, including an app that downloads installation packages from SharePoint and packages them for deployment',
            'Provided back-end and front-end support for the browser-based version of the application',
          ],
        },
        {
          title: 'City Portal',
          technologies: '.NET Core 2.2, C#, PostgreSQL, AngularJS',
          highlights: [
            'Developed and maintained a web-based city portal using .NET Core 2.2, C#, PostgreSQL and AngularJS',
            'Implemented new front-end and back-end features to improve user experience',
            'Optimized performance and maintained existing components',
            'Participated in feature estimation and project planning',
            'Collaborated with the team to ensure timely delivery of updates and enhancements',
          ],
        },
      ],
      achievements:
        'improved performance and functionality of both desktop and web apps. Delivered automation tools to streamline deployment and enhanced user experience through new features and optimizations.',
    },
  ],
  education: [
    [
      'Woolf Remote',
      'Master of Science in Computer Science · thesis: Budget Planner · degree pending 09.2024 - Present',
    ],
    ['IT STEP Academy Odesa, Ukraine', 'Software Engineering 09.2019 - 06.2022'],
    [
      'Donetsk National Technical University Donetsk, Ukraine',
      "Specialist's degree in Mechanical Design 2009 - 2014",
    ],
  ],
} as const;
