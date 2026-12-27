# Job board support

| Source | Get listings in JobAgent | Prepare an application |
| --- | --- | --- |
| Greenhouse employer boards | Add the employer board slug under preferences.atsBoards. | Choose Prepare in Chrome for a hosted posting. JobAgent fills known contact fields and reports required questions. You attach the CV and submit on the employer page. |
| Ashby employer boards | Configure a published employer board where its use is permitted. | Prepare in Chrome opens the hosted application tab and fills verified fields. Uploads, unknown answers and submission stay in Chrome. |
| Lever employer boards | Add the employer board slug. | Open the posting. Generic Auto-Fill may work on compatible native forms. Verification and screening require review. |
| Adzuna India | Use ADZUNA_COUNTRY=in and your Adzuna key. | Follow the listing to its employer and check the application method. |
| Reed UK, NHS Jobs, Remotive, Arbeitnow, Himalayas, public HTTPS RSS | Use Run Discovery with search keywords and supported feeds. | Follow the posting. |
| Indeed and Indeed India | Search Indeed directly and paste selected URLs into Add Job. The partner posting API is not an applicant job-list API. | JobAgent does not autofill or auto-submit on Indeed. Indeed prohibits third-party automation of its application process outside its approved tools. |
| Naukri | Search Naukri directly and paste selected URLs into Add Job. No public applicant listing integration was verified. | JobAgent does not autofill or auto-submit on Naukri. Use its normal application flow or Naukri's own Neo if available on your account. |
| LinkedIn, Foundit, Shine, Apna, Internshala | Search the board and add chosen jobs manually. | Apply on the board or follow its employer link. |

For Indeed or Naukri jobs, JobAgent can organise links you supply, prepare drafts from verified profile facts, and track where you applied. If a listing has an employer-site link, save that employer URL separately and use the employer's usual form. To make an India list in JobAgent, set your search location, enable India-only discovery, and run Discovery with Adzuna India or employer boards you have configured.

Official references

- [Indeed terms](https://www.indeed.com/legal) and [Indeed partner Job Sync documentation](https://docs.indeed.com/job-sync-api/)
- [Naukri Neo](https://www.naukri.com/naukri360/neo-auto-apply-job-agent)
- [Greenhouse Job Board API](https://docs.greenhouse.io/job-board.html) and [Ashby authenticated application submission](https://developers.ashbyhq.com/reference/applicationformsubmit). The employer APIs require employer-side authorization. JobAgent uses the public hosted form for applicant preparation.
