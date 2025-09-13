import { Octokit } from '@octokit/rest'
import { Client as TypesenseClient } from 'typesense'
import { H3Event } from 'h3'

const typesense = new TypesenseClient({
    nodes: [{
        host: 'lxxxxxxzo47p-1.a1.typesense.net',
        port: 443,
        protocol: 'https',
    }],
    apiKey: '',
});

const octokit = new Octokit({
    auth: 'github_pYBQhFrzU0i'
});


const issuesSchema = {
    name: 'github_issues',
    fields: [
        { name: 'issue_number', type: 'int32', sort: true },
        { name: 'title', type: 'string' },
        { name: 'body', type: 'string' },
        { name: 'state', type: 'string', facet: true },
        { name: 'created_at', type: 'string', sort: true },
        { name: 'updated_at', type: 'string', sort: true },
        { name: 'comments', type: 'string[]' },
        { name: 'labels', type: 'string[]', facet: true, optional: true },
        { name: 'author', type: 'string', facet: true },
        { name: 'issue_url', type: 'string' }
    ]
}

async function initializeTypesense() {
    try {
        await typesense.collections('github_issues').delete()
    } catch (error) {
        console.log('Collection does not exist yet')
    }

    await typesense.collections().create(issuesSchema)
}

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

async function fetchAllIssues(owner: string, repo: string) {
    return await octokit.paginate('GET /repos/{owner}/{repo}/issues', {
        owner,
        repo,
        state: 'all',
        per_page: 100
    })
}

async function syncRepositoryIssues(owner: string, repo: string) {
    const issues = await fetchAllIssues(owner, repo)
    const results = []

    for (const issue of issues) {
        try {
            if (issue.pull_request) continue
            const comments = await octokit.paginate('GET /repos/{owner}/{repo}/issues/{issue_number}/comments', {
                owner,
                repo,
                issue_number: issue.number
            })
            const formattedIssue = formatIssueForTypesense(issue, comments)
            await typesense.collections('github_issues').documents().upsert(formattedIssue)
            results.push({
                issue_number: issue.number,
                success: true
            })
        } catch (error: any) {
            results.push({
                issue_number: issue.number,
                success: false,
                error: error.message
            })
        }
    }

    return results
}

export default defineEventHandler(async (event: H3Event) => {
    try {
        await initializeTypesense()
        const body = await readBody(event)

        console.log(body)

        if (!body || !Array.isArray(body)) {
            throw createError({
                statusCode: 400,
                message: 'Invalid request body. Expected array of repositories.'
            })
        }

        const results = []

        for (const repo of body) {
            try {
                const syncResults = await syncRepositoryIssues(repo.owner, repo.repo)
                results.push({
                    repository: `${repo.owner}/${repo.repo}`,
                    issues: syncResults,
                    success: true
                })
            } catch (error: any) {
                results.push({
                    repository: `${repo.owner}/${repo.repo}`,
                    error: error.message,
                    success: false
                })
            }
        }

        return {
            success: true,
            data: results
        }
    } catch (error: any) {
        throw createError({
            statusCode: 500,
            message: `Failed to sync issues: ${error.message}`
        })
    }
})