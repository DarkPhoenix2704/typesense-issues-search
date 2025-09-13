import { Client as TypesenseClient } from 'typesense'
import { H3Event } from 'h3'

const typesense = new TypesenseClient({
    nodes: [{
        host: 'lsacccc0r1vm3zo47p-1.a1.typesense.net',
        port: 443,
        protocol: 'https',
    }],
    apiKey: '',
});

export default defineEventHandler(async (event: H3Event) => {
    try {
        const searchResults = await typesense
            .collections('github_issues')
            .documents()
            .search({
                q: '*',
                query_by: 'title',
                per_page: 0,
                facet_by: 'labels',
                max_facet_values: 250
            })

        const labels = searchResults.facet_counts?.[0]?.counts || []

        return {
            success: true,
            data: labels.map(label => ({
                name: label.value,
                count: label.count
            }))
        }
    } catch (error: any) {
        throw createError({
            statusCode: error.httpStatus || 500,
            message: `Failed to fetch labels: ${error.message}`
        })
    }
})