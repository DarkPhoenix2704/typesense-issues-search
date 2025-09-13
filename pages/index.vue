<script setup>
import { ref, computed, onMounted } from 'vue'
import {
  Search,
  User,
  Calendar,
  FileText,
  Loader2,
  AlertCircle
} from 'lucide-vue-next'

import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Alert,
  AlertTitle,
  AlertDescription,
} from '@/components/ui/alert'
import dayjs from "dayjs";
import {
  Pagination,
  PaginationEllipsis,
  PaginationFirst,
  PaginationLast,
  PaginationList,
  PaginationListItem,
  PaginationNext,
  PaginationPrev,
} from '@/components/ui/pagination'
const searchQuery = ref('')
const state = ref('')
const currentPage = ref(1)
const perPage = ref(10)
const loading = ref(false)
const results = ref({ hits: [], found: 0 })

const totalPages = computed(() => {
  if (!results.value.found) return 0
  return Math.ceil(results.value.found / perPage.value)
})

function truncate(text, length) {
  if (!text) return ''
  return text.length > length ? text.slice(0, length) + '...' : text
}

async function search() {
  loading.value = true
  try {
    const params = new URLSearchParams({
      q: searchQuery.value || '*',
      page: currentPage.value,
      per_page: perPage.value
    })

    if (state.value && state.value !== 'all') {
      params.append('filter_by', `state:=${state.value}`)
    }

    const response = await fetch(`/api/search?${params.toString()}`)
    const data = await response.json()

    if (data.success) {
      results.value = data.data
    } else {
      throw new Error(data.message)
    }
  } catch (error) {
    console.error('Search failed:', error)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  search()
})

const handlePageChange = (page) => {
  currentPage.value = page
  search()
}

const openURL = (hit) => {
  window.open(hit?.document?.issue_url, '_blank')
}


</script>

<template>
  <div class="container mx-auto px-4 py-8">
    <Card class="mb-8">
      <CardHeader>
        <CardTitle class="text-3xl">Search Noco GitHub Issues</CardTitle>
      </CardHeader>
      <CardContent>
        <div class="flex gap-4">
          <Input
              v-model="searchQuery"
              placeholder="Search issues..."
              class="flex-1"
              @keyup.enter="search"
          />
          <Button @click="search" class="shrink-0">
            <Search class="mr-2 h-4 w-4" />
            Search
          </Button>
        </div>

        <div class="flex gap-4 mt-4">
          <Select v-model="state" @update:modelValue="search">
            <SelectTrigger class="w-[180px]">
              <SelectValue placeholder="Select State" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All States</SelectItem>
              <SelectItem value="open">Open</SelectItem>
              <SelectItem value="closed">Closed</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </CardContent>
    </Card>

    <div v-if="loading" class="text-center py-8">
      <Loader2 class="h-12 w-12 animate-spin mx-auto" />
    </div>

    <div v-else-if="results.hits?.length">
      <div class="flex items-center gap-2 text-muted-foreground mb-6">
        <FileText class="h-4 w-4" />
        <span>Found {{ results.found }} results</span>
      </div>

      <div class="space-y-4">
        <Card
            v-for="hit in results.hits"
            :key="hit.document.issue_number"
            class="hover:shadow-lg cursor-pointer transition-shadow"
            @click="openURL(hit)"
        >
          <CardHeader>
            <CardTitle class="flex items-start gap-4">
              #{{ hit.document.issue_number }} {{ hit.document.title }}
            </CardTitle>
            <CardDescription>
              <div class="flex flex-wrap gap-2 items-center">
                <Badge class="capitalize" :variant="hit.document.state === 'open' ? 'default' : 'destructive'">
                  {{ hit.document.state }}
                </Badge>
                <span class="text-sm text-muted-foreground flex items-center gap-1">
                  <User class="h-4 w-4" />
                  {{ hit.document.author }}
                </span>
                <span class="text-sm text-muted-foreground flex items-center gap-1">
                  <Calendar class="h-4 w-4" />
                  {{dayjs(hit.document.created_at).format('MMM D, YYYY')}}
                </span>
              </div>
            </CardDescription>
          </CardHeader>

          <CardContent>
            <p v-if="hit.document.body" class="text-muted-foreground mb-4">
              {{ truncate(hit.document.body, 300) }}
            </p>

            <div v-if="hit.document.labels?.length" class="flex flex-wrap gap-2">
              <Badge
                  v-for="label in hit.document.labels"
                  :key="label"
                  variant="outline"
              >
                {{ label }}
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>

      <div class="flex justify-center mt-8">
        <Pagination
            v-slot="{ page }"
            :items-per-page="perPage"
            :total="results.found"
            :sibling-count="1"
            show-edges
            :default-page="currentPage"
            @update:page="handlePageChange"
        >
          <PaginationList v-slot="{ items }" class="flex items-center gap-1">
            <PaginationFirst />
            <PaginationPrev />
            <template v-for="(item, index) in items">
              <PaginationListItem v-if="item.type === 'page'" :key="index" :value="item.value" as-child>
                <Button class="w-10 h-10 p-0" :variant="item.value === page ? 'default' : 'outline'" :disabled="item.value === page">
                  {{ item.value }}
                </Button>
              </PaginationListItem>
              <PaginationEllipsis v-else :key="item.type" :index="index" />
            </template>
            <PaginationNext />
            <PaginationLast />
          </PaginationList>
        </Pagination>
      </div>
    </div>

    <Alert v-else-if="!loading && searchQuery" variant="destructive">
      <AlertCircle class="h-4 w-4" />
      <AlertTitle>No Results</AlertTitle>
      <AlertDescription>
        No issues found matching your search criteria.
      </AlertDescription>
    </Alert>
  </div>
</template>