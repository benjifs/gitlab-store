const Base64 = {
	encode: content => Buffer.from(content).toString('base64'),
	decode: content => Buffer.from(content, 'base64').toString('utf8'),
}

// https://docs.gitlab.com/api/repository_files
export default class GitLabStore {
	#token
	#projectId
	#branch
	#committer

	/**
	 * @typedef {Object} Committer
	 * @property {string} name
	 * @property {string} email
	 */

	/**
	 * @typedef {Object} GitLabOptions
	 * @property {string} token - GitLab access token
	 * @property {string} [projectId] - GitLab Project ID (https://docs.gitlab.com/api/rest/#namespaced-paths)
	 * @property {string} user - GitLab username
	 * @property {string} repo - GitLab repository name
	 * @property {string} [branch] - GitLab branch (defaults to 'HEAD')
	 * @property {Committer} [committer] - Custom committer info
	 */

	/**
	 * @param {GitLabOptions} options
	 */
	constructor({ token, projectId, user, repo, branch = 'HEAD', committer }) {
		this.#token = token
		this.#projectId = projectId
		// https://docs.gitlab.com/api/rest/#namespaced-paths
		if (!projectId) this.#projectId = encodeURIComponent(`${user}/${repo}`)
		this.#branch = branch // Default: the repository's default branch
		this.#committer = committer // Default: the authenticated user
	}

	// https://docs.gitlab.com/ee/api/repository_files.html#get-file-from-repository
	async createFile(filename, content) {
		console.log('GITLAB.createFile', content)
		return await this.upload('POST', filename, {
			content,
			commit_message: `add: ${filename}`,
		})
	}

	// https://docs.gitlab.com/ee/api/repository_files.html#update-existing-file-in-repository
	async updateFile(filename, content) {
		console.log('GITLAB.updateFile', content)
		return await this.upload('PUT', filename, {
			content,
			commit_message: `update: ${filename}`,
		})
	}

	// https://docs.gitlab.com/ee/api/repository_files.html#get-file-from-repository
	async uploadImage(filename, file) {
		console.log('GITLAB.uploadImage', filename, file.filename)
		return await this.upload('POST', filename, {
			encoding: 'base64',
			content: Base64.encode(file.content),
			commit_message: `upload: ${filename}`,
		})
	}

	async upload(method, filename, json) {
		return await this.request(method, `repository/files/${encodeURIComponent(filename)}`, json)
	}

	#getBranchParam = () => this.#branch ? `?ref=${this.#branch}` : ''

	#getPathParam = (path) => `&path=${encodeURIComponent(path)}`

	// https://docs.gitlab.com/ee/api/repository_files.html#get-file-from-repository
	async getFile(filename) {
		const body = await this.request('GET', `repository/files/${this.#getBranchParam()}${this.#getPathParam(filename)}`)
		if (body) {
			return {
				filename,
				content: body,
			}
		}
	}

	// https://docs.gitlab.com/ee/api/repositories.html#list-repository-tree
	// `per_page` default is 20 (MAX 100)
	async getDirectory(dir) {
		const body = await this.request('GET', `repository/tree/${this.#getBranchParam()}${this.#getPathParam(dir)}`)
		if (Array.isArray(body)) return { files: body }
	}

	// https://docs.gitlab.com/api/repository_files/#delete-existing-file-in-repository
	async deleteFile(filename) {
		return await this.request('DELETE', `repository/files/${encodeURIComponent(filename)}`, {
			commit_message: `delete: ${filename}`,
		})
	}

	async request(method = 'GET', endpoint, json = null) {
		console.log(`GITLAB.${method}`, endpoint)
		if (json && json !== true) {
			if (this.#branch) json.branch = this.#branch
			if (this.#committer) {
				json.author_email = this.#committer.email,
				json.author_name = this.#committer.name
			}
		}
		try {
			const res = await fetch(`https://gitlab.com/api/v4/projects/${this.#projectId}/${endpoint}`, {
				method,
				headers: {
					'PRIVATE-TOKEN': this.#token,
					...(json && { 'Content-Type': 'application/json' }),
				},
				...(json && { body: JSON.stringify(json) }),
			})
			if (!res.ok) {
				console.error('ERROR', res)
				return null
			}
			const body = await res.json()
			console.log('└─>', body)
			// DELETE does not return a body so return a success message
			return body || { success: true }
		} catch(err) {
			const { response } = err
			console.error('ERROR', response.statusCode, response.body)
		}
	}
}
