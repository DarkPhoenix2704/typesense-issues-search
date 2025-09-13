import {Client as TypesenseClient} from 'typesense';
import {defineEventHandler, H3Event} from 'h3';

const typesense = new TypesenseClient({
    nodes: [{
        host: 'lxxxxx.a1.typesense.net',
        port: 443,
        protocol: 'https',
    }],
    apiKey: '',
});

// Define interface for search parameters
interface SearchParams {
    q?: string              // Search query
    query_by?: string       // Fields to search in
    filter_by?: string      // Filter conditions
    page?: number          // Page number
    per_page?: number      // Results per page
    include_fields?: string // Fields to include in results
    exclude_fields?: string // Fields to exclude from results
}

// Default search parameters
const DEFAULT_SEARCH_PARAMS = {
    query_by: 'title,body,comments',
    per_page: 20,
    page: 1
}

export default defineEventHandler(async (event: H3Event) => {
    try {
        // Get query parameters
        const query = getQuery(event)

        // Build search parameters
        const searchParams: SearchParams = {
            q: query.q as string || '*',
            query_by: query.query_by as string || DEFAULT_SEARCH_PARAMS.query_by,
            per_page: parseInt(query.per_page as string) || DEFAULT_SEARCH_PARAMS.per_page,
            page: parseInt(query.page as string) || DEFAULT_SEARCH_PARAMS.page
        }

        // Add optional parameters if they exist
        if (query.filter_by) searchParams.filter_by = query.filter_by as string

        // Perform search
        const searchResults = await typesense
            .collections('github_issues')
            .documents()
            .search(searchParams)

        // Format response
        return {
            success: true,
            data: {
                hits: searchResults.hits,
                found: searchResults.found,
                page: searchResults.page,
                per_page: searchParams.per_page,
                total_pages: Math.ceil(searchResults.found / searchParams.per_page)
            }
        }

    } catch (error: any) {
        throw createError({
            statusCode: error.httpStatus || 500,
            message: `Search failed: ${error.message}`
        })
    }
})