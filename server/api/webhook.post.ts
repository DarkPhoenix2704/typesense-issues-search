import { Client as TypesenseClient } from 'typesense'
import { Octokit } from '@octokit/rest'
import { H3Event } from 'h3'

const typesense = new TypesenseClient({
    nodes: [{
        host: 'lxxxxx1.a1.typesense.net',
        port: 443,
        protocol: 'https',
    }],
    apiKey: '',
});

const octokit = new Octokit({
    auth: 'github_paxxxxxTc3gZCL44BYBQhFrzU0i'
});

function formatIssueForTypesense(issue: any, comments: any[] = []) {
    return {
        issue_number: issue.number,
        title: issue.title,
        body: issue.body || '',
        state: issue.state,
        created_at: issue.created_at,
        updated_at: issue.updated_at,
        comments: comments.map(comment => comment.body),
        labels: issue.labels.map((label: any) => label.name),
        author: issue.user?.login || 'unknown',
        issue_url: issue.html_url
    }
}

async function fetchComments(owner: string, repo: string, issue_number: number) {
    const comments = await octokit.paginate('GET /repos/{owner}/{repo}/issues/{issue_number}/comments', {
        owner,
        repo,
        issue_number
    })
    return comments
}

export default defineEventHandler(async (event: H3Event) => {
    try {
        const githubEvent = event.headers.get('x-github-event')

        const payload = await readBody(event)
        const { repository, issue } = payload

        switch (githubEvent) {
            case 'issues':
                switch (payload.action) {
                    case 'opened':
                    case 'edited':
                    case 'labeled':
                    case 'unlabeled':
                    case 'closed':
                    case 'reopened': {
                        const comments = await fetchComments(
                            repository.owner.login,
                            repository.name,
                            issue.number
                        )

                        // Format and upsert the issue
                        const formattedIssue = formatIssueForTypesense(issue, comments)
                        await typesense
                            .collections('github_issues')
                            .documents()
                            .upsert(formattedIssue)

                        break
                    }
                    case 'deleted': {
                        // Delete the issue from Typesense
                        await typesense
                            .collections('github_issues')
                            .documents()
                            .delete(`${issue.number}`)

                        break
                    }
                }
                break

            case 'issue_comment':
                switch (payload.action) {
                    case 'created':
                    case 'edited':
                    case 'deleted': {
                        const [issueData, comments] = await Promise.all([
                            octokit.issues.get({
                                owner: repository.owner.login,
                                repo: repository.name,
                                issue_number: issue.number
                            }),
                            fetchComments(
                                repository.owner.login,
                                repository.name,
                                issue.number
                            )
                        ])

                        const formattedIssue = formatIssueForTypesense(issueData.data, comments)
                        await typesense
                            .collections('github_issues')
                            .documents()
                            .upsert(formattedIssue)

                        break
                    }
                }
                break
        }

        return {
            success: true,
            message: 'Webhook processed successfully'
        }

    } catch (error: any) {
        console.error('Webhook Error:', error)
        throw createError({
            statusCode: error.status || 500,
            message: `Webhook processing failed: ${error.message}`
        })
    }
})