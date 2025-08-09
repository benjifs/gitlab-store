import assert from 'node:assert'
import { describe, it, beforeEach, mock } from 'node:test'

import GitLabStore from '../index.js'

describe('GitLab', () => {
	const props = {
		token: '123456',
		user: 'user',
		repo: 'repo',
	}

	const filename = 'src/articles/123.md'
	const content = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor.'
	const b64 = Buffer.from(content).toString('base64')
	const file = { content: b64, sha: 'abc123' }

	let gitlab
	beforeEach(() => {
		gitlab = new GitLabStore(props)
	})

	const mockFetch = (status, response) => {
		mock.method(global, 'fetch', async () => ({
			get ok() { return [200, 204].includes(status) },
			json: () => response,
			status,
		}))
	}

	describe('createFile', () => {
		it('new file', async () => {
			mockFetch(200, { file_path: filename })
			const result = await gitlab.createFile(filename, content)
			assert.ok(result?.file_path)
		})

		it('file exists', async () => {
			mockFetch(400, { message: 'A file with this name already exists' })
			const result = await gitlab.createFile(filename, content)
			assert.ok(!result)
		})
	})

	describe('updateFile', () => {
		it('update file', async () => {
			mockFetch(200, { file_path: filename })
			const result = await gitlab.updateFile(filename, content)
			assert.ok(result?.file_path)
		})

		it('file does not exist', async () => {
			mockFetch(400, { message: 'A file with this name doesn\'t exist' })
			const result = await gitlab.updateFile(filename, content)
			assert.ok(!result)
		})
	})

	describe('uploadImage', () => {
		it('valid file', async () => {
			mockFetch(200, { file_path: filename })
			const result = await gitlab.uploadImage(filename, { content })
			assert.ok(result?.file_path)
		})
	})

	describe('getFile', () => {
		it('file exists', async () => {
			mockFetch(200, content)
			const result = await gitlab.getFile(filename)
			assert.ok(result)
			assert.equal(result.filename, filename)
			assert.equal(result.content, content)
		})

		it('file does not exist', async () => {
			mockFetch(404)
			const result = await gitlab.getFile(filename)
			assert.ok(!result)
		})
	})

	describe('getDirectory', () => {
		it('directory exists', async () => {
			const item = {
				id: 'a1e8f8d745cc87e3a9248358d9352bb7f9a0aeba',
				name: 'html',
				type: 'tree',
				path: 'files/html',
				mode: '040000',
			}

			mockFetch(200, [ item, item, item ])
			const result = await gitlab.getDirectory('dir')
			assert.ok(result.files)
			assert.equal(result.files.length, 3)
		})

		it('directory does not exist', async () => {
			mockFetch(404)
			const result = await gitlab.getDirectory('dir')
			assert.ok(!result)
		})
	})

	describe('deleteFile', () => {
		it('file exists', async () => {
			mockFetch(204)
			const result = await gitlab.deleteFile(filename, file)
			assert.ok(result)
		})

		it('file does not exist', async () => {
			mockFetch(400)
			const result = await gitlab.deleteFile(filename, file)
			assert.ok(!result)
		})
	})
})
