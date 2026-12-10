import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'
import TextField from '@mui/material/TextField'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import { useTheme } from '@mui/material/styles'
import { DataGrid, GridRenderCellParams, GridSortModel } from 'src/views/components/DataGrid'
import { useTranslation } from 'react-i18next'
import { useDropzone } from 'react-dropzone'
import { useSelector } from 'react-redux'
import toast from 'react-hot-toast'
import Icon from 'src/@core/components/icon'
import LoadingDialog from 'src/views/components/LoadingDialog'
import { useErrorHandler } from 'src/hooks/useErrorHandler'
import { AuthContext } from 'src/context/AuthContext'
import { RootState } from 'src/reducers/types/types'
import {
  deleteTrainingActionFile,
  downloadTrainingActionFile,
  getTrainingActionFiles,
  updateTrainingActionFile,
  uploadTrainingActionFile
} from 'src/api/api'

type Props = {
  open: boolean
  trainingActionId: number
}

type TrainingActionFileRow = {
  id: number
  training_action_id: number
  name: string
  original_filename: string
  mime_type?: string | null
  size?: number | null
  created_at?: string | null
}

const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024 // 20 MB

const ACCEPTED_FILE_TYPES: Record<string, string[]> = {
  'application/pdf': ['.pdf'],
  'application/msword': ['.doc'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
  'application/vnd.ms-excel': ['.xls'],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
  'application/vnd.ms-powerpoint': ['.ppt'],
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['.pptx'],
  'image/*': ['.jpg', '.jpeg', '.png', '.gif', '.webp'],
  'application/zip': ['.zip'],
  'application/x-zip-compressed': ['.zip'],
  'application/x-rar-compressed': ['.rar'],
  'application/vnd.rar': ['.rar'],
  'text/plain': ['.txt'],
  'text/csv': ['.csv']
}

const formatFileSize = (bytes?: number | null) => {
  if (!bytes || bytes <= 0) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

const formatDate = (value?: string | null) => {
  if (!value) return ''
  const datePart = String(value).slice(0, 10)
  const [y, m, d] = datePart.split('-')
  if (!y || !m || !d) return datePart

  return `${d}/${m}/${y}`
}

const isPreviewableFile = (row: TrainingActionFileRow) => {
  const mime = (row.mime_type || '').toLowerCase()
  const filename = (row.original_filename || '').toLowerCase()

  return (
    mime === 'application/pdf' ||
    mime.startsWith('image/') ||
    /\.(pdf|jpg|jpeg|png|gif|webp)$/i.test(filename)
  )
}

const isPdfFile = (row: TrainingActionFileRow) => {
  const mime = (row.mime_type || '').toLowerCase()
  const filename = (row.original_filename || '').toLowerCase()

  return mime === 'application/pdf' || filename.endsWith('.pdf')
}

const TrainingActionsFilesTab: React.FC<Props> = ({ open, trainingActionId }) => {
  const { t } = useTranslation()
  const theme = useTheme()
  const { handleError } = useErrorHandler()
  const { logout } = useContext(AuthContext)

  const handleErrorRef = useRef(handleError)
  const logoutRef = useRef(logout)
  useEffect(() => {
    handleErrorRef.current = handleError
  }, [handleError])
  useEffect(() => {
    logoutRef.current = logout
  }, [logout])

  const userPermissions = useSelector((state: RootState) => state.auth.permissions) as string[]
  const canEdit = Array.isArray(userPermissions) && userPermissions.includes('edit.training_actions')

  const [rows, setRows] = useState<TrainingActionFileRow[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const [paginationModel, setPaginationModel] = useState({ page: 0, pageSize: 10 })
  const [sortModel, setSortModel] = useState<GridSortModel>([{ field: 'created_at', sort: 'desc' }])

  // Upload dialog state
  const [uploadOpen, setUploadOpen] = useState(false)
  const [uploadName, setUploadName] = useState('')
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const [uploadError, setUploadError] = useState('')

  // Rename dialog state
  const [editingRow, setEditingRow] = useState<TrainingActionFileRow | null>(null)
  const [editName, setEditName] = useState('')

  // Delete dialog state
  const [deletingRow, setDeletingRow] = useState<TrainingActionFileRow | null>(null)

  // Preview dialog state
  const [previewState, setPreviewState] = useState<{
    url: string
    title: string
    isPdf: boolean
  } | null>(null)

  const reqIdRef = useRef(0)

  const fetchFiles = useCallback(async () => {
    if (!open || !trainingActionId) return

    const myReqId = ++reqIdRef.current
    setLoading(true)

    try {
      const field = sortModel?.[0]?.field ?? 'created_at'
      const dir = sortModel?.[0]?.sort ?? 'desc'
      const sort = dir === 'asc' ? field : `-${field}`

      const res = await getTrainingActionFiles(trainingActionId, {
        perPage: paginationModel.pageSize,
        page: paginationModel.page + 1,
        sort
      })

      if (myReqId !== reqIdRef.current) return

      setTotal(res.data?.data?.meta?.total ?? 0)
      setRows(res.data?.data?.files ?? [])
    } catch (error) {
      if (myReqId === reqIdRef.current) handleErrorRef.current(error, logoutRef.current)
    } finally {
      if (myReqId === reqIdRef.current) setLoading(false)
    }
  }, [open, trainingActionId, paginationModel.page, paginationModel.pageSize, sortModel])

  useEffect(() => {
    fetchFiles()
  }, [fetchFiles])

  useEffect(() => {
    if (!open || !trainingActionId) return
    setPaginationModel(prev => (prev.page === 0 ? prev : { ...prev, page: 0 }))
  }, [open, trainingActionId])

  useEffect(() => {
    return () => {
      if (previewState?.url) {
        URL.revokeObjectURL(previewState.url)
      }
    }
  }, [previewState])

  const closePreview = () => {
    if (previewState?.url) {
      URL.revokeObjectURL(previewState.url)
    }
    setPreviewState(null)
  }

  const handlePreview = async (row: TrainingActionFileRow) => {
    setLoading(true)
    try {
      const res = await downloadTrainingActionFile(trainingActionId, row.id)
      const mimeType =
        row.mime_type ||
        (isPdfFile(row) ? 'application/pdf' : res.headers?.['content-type'] || 'application/octet-stream')
      const blob = new Blob([res.data], { type: mimeType })
      const url = URL.createObjectURL(blob)

      setPreviewState({
        url,
        title: row.name || row.original_filename,
        isPdf: isPdfFile(row)
      })
    } catch (error) {
      handleErrorRef.current(error, logoutRef.current)
    } finally {
      setLoading(false)
    }
  }

  const handleDownload = async (row: TrainingActionFileRow) => {
    setLoading(true)
    try {
      const res = await downloadTrainingActionFile(trainingActionId, row.id)
      const blob = new Blob([res.data], {
        type: row.mime_type || res.headers?.['content-type'] || 'application/octet-stream'
      })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = row.original_filename || row.name || 'archivo'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
    } catch (error) {
      handleErrorRef.current(error, logoutRef.current)
    } finally {
      setLoading(false)
    }
  }

  const openUploadDialog = () => {
    setUploadName('')
    setUploadFile(null)
    setUploadError('')
    setUploadOpen(true)
  }

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    multiple: false,
    maxSize: MAX_FILE_SIZE_BYTES,
    accept: ACCEPTED_FILE_TYPES,
    onDrop: (acceptedFiles, fileRejections) => {
      if (fileRejections.length > 0) {
        setUploadFile(null)
        setUploadError(t('Please select a valid file (max. 20 MB)'))

        return
      }

      const file = acceptedFiles[0]
      if (!file) return

      setUploadError('')
      setUploadFile(file)
      setUploadName(prev => {
        if (prev.trim()) return prev

        return file.name.replace(/\.[^/.]+$/, '')
      })
    }
  })

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!uploadName.trim()) {
      setUploadError(t('The name is required'))

      return
    }

    if (!uploadFile) {
      setUploadError(t('The file is required'))

      return
    }

    const formData = new FormData()
    formData.append('name', uploadName.trim())
    formData.append('file', uploadFile)

    setSubmitting(true)
    try {
      await uploadTrainingActionFile(trainingActionId, formData)
      toast.success(t('File uploaded successfully'))
      setUploadOpen(false)
      fetchFiles()
    } catch (error) {
      handleErrorRef.current(error, logoutRef.current)
    } finally {
      setSubmitting(false)
    }
  }

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingRow || !editName.trim()) return

    setSubmitting(true)
    try {
      await updateTrainingActionFile(trainingActionId, editingRow.id, { name: editName.trim() })
      toast.success(t('File updated successfully'))
      setEditingRow(null)
      fetchFiles()
    } catch (error) {
      handleErrorRef.current(error, logoutRef.current)
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteConfirm = async () => {
    if (!deletingRow) return

    setSubmitting(true)
    try {
      await deleteTrainingActionFile(trainingActionId, deletingRow.id)
      toast.success(t('File deleted successfully'))
      setDeletingRow(null)
      fetchFiles()
    } catch (error) {
      handleErrorRef.current(error, logoutRef.current)
    } finally {
      setSubmitting(false)
    }
  }

  const columns = useMemo(
    () => [
      {
        flex: 0.28,
        minWidth: 200,
        field: 'name',
        headerName: t('Name'),
        headerAlign: 'center' as const,
        renderCell: (params: GridRenderCellParams<TrainingActionFileRow>) => (
          <Typography noWrap variant='body2' sx={{ fontWeight: 600 }}>
            {params.row?.name ?? ''}
          </Typography>
        )
      },
      {
        flex: 0.28,
        minWidth: 200,
        field: 'original_filename',
        headerName: t('File'),
        headerAlign: 'center' as const,
        renderCell: (params: GridRenderCellParams<TrainingActionFileRow>) => (
          <Typography noWrap variant='body2'>
            {params.row?.original_filename ?? ''}
          </Typography>
        )
      },
      {
        flex: 0.14,
        minWidth: 110,
        field: 'size',
        headerName: t('Size'),
        headerAlign: 'center' as const,
        align: 'center' as const,
        renderCell: (params: GridRenderCellParams<TrainingActionFileRow>) => (
          <Typography variant='body2'>{formatFileSize(params.row?.size)}</Typography>
        )
      },
      {
        flex: 0.15,
        minWidth: 130,
        field: 'created_at',
        headerName: t('Uploaded at'),
        headerAlign: 'center' as const,
        align: 'center' as const,
        renderCell: (params: GridRenderCellParams<TrainingActionFileRow>) => (
          <Typography variant='body2'>{formatDate(params.row?.created_at)}</Typography>
        )
      },
      {
        flex: 0.18,
        minWidth: 160,
        field: 'actions',
        headerName: t('Actions'),
        headerAlign: 'center' as const,
        align: 'center' as const,
        sortable: false,
        filterable: false,
        disableColumnMenu: true,
        renderCell: (params: GridRenderCellParams<TrainingActionFileRow>) => {
          const row = params.row

          return (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              {isPreviewableFile(row) && (
                <Tooltip title={t('Preview')} placement='top'>
                  <IconButton size='small' onClick={() => handlePreview(row)}>
                    <Icon icon='tabler:eye' fontSize={20} />
                  </IconButton>
                </Tooltip>
              )}

              <Tooltip title={t('Download')} placement='top'>
                <IconButton size='small' onClick={() => handleDownload(row)}>
                  <Icon icon='tabler:download' fontSize={20} />
                </IconButton>
              </Tooltip>

              {canEdit && (
                <>
                  <Tooltip title={t('Edit name')} placement='top'>
                    <IconButton
                      size='small'
                      onClick={() => {
                        setEditingRow(row)
                        setEditName(row.name || '')
                      }}
                    >
                      <Icon icon='tabler:edit' fontSize={20} />
                    </IconButton>
                  </Tooltip>

                  <Tooltip title={t('Delete')} placement='top'>
                    <IconButton size='small' color='error' onClick={() => setDeletingRow(row)}>
                      <Icon icon='tabler:trash' fontSize={20} />
                    </IconButton>
                  </Tooltip>
                </>
              )}
            </Box>
          )
        }
      }
    ],
    [t, canEdit]
  )

  return (
    <Card>
      <CardContent>
        <Box sx={{ mb: 3, display: 'flex', justifyContent: 'flex-start' }}>
          {canEdit && (
            <Button variant='contained' type='button' onClick={openUploadDialog}>
              <Icon icon='tabler:upload' fontSize={20} style={{ marginRight: 6 }} />
              {t('Upload file')}
            </Button>
          )}
        </Box>

        <Box sx={{ height: '60vh', width: '100%' }}>
          <DataGrid
            disableColumnFilter
            disableRowSelectionOnClick
            rows={rows}
            columns={columns}
            rowCount={total}
            loading={loading}
            paginationMode='server'
            sortingMode='server'
            pageSizeOptions={[10, 25, 50, 100]}
            paginationModel={paginationModel}
            onPaginationModelChange={model => {
              setPaginationModel(prev => (prev.page === model.page && prev.pageSize === model.pageSize ? prev : model))
            }}
            sortModel={sortModel}
            onSortModelChange={model => {
              const next = model?.length ? model : [{ field: 'created_at', sort: 'desc' as const }]
              setSortModel(prev => {
                const p0 = prev?.[0]
                const n0 = next?.[0]
                if (p0?.field === n0?.field && p0?.sort === n0?.sort) return prev

                return next
              })
            }}
          />
        </Box>
      </CardContent>

      {/* Upload Dialog */}
      <Dialog open={uploadOpen} onClose={() => !submitting && setUploadOpen(false)} fullWidth maxWidth='sm'>
        <form onSubmit={handleUploadSubmit}>
          <DialogTitle>{t('Upload file')}</DialogTitle>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 3, pt: '12px !important' }}>
            <TextField
              fullWidth
              required
              label={t('Name')}
              value={uploadName}
              onChange={e => setUploadName(e.target.value)}
              disabled={submitting}
            />

            <Box
              {...getRootProps()}
              sx={{
                border: `2px dashed ${isDragActive ? theme.palette.primary.main : theme.palette.divider}`,
                borderRadius: 1,
                p: 4,
                textAlign: 'center',
                cursor: 'pointer',
                backgroundColor: isDragActive ? theme.palette.action.hover : 'transparent'
              }}
            >
              <input {...getInputProps()} />
              <Icon icon='tabler:cloud-upload' fontSize='2.5rem' />
              <Typography variant='body1' sx={{ mt: 1 }}>
                {uploadFile ? uploadFile.name : t('Drop your file here or click to select')}
              </Typography>
              {uploadFile ? (
                <Typography variant='caption' color='text.secondary'>
                  {formatFileSize(uploadFile.size)}
                </Typography>
              ) : (
                <Typography variant='caption' color='text.secondary'>
                  {t('Allowed formats: PDF, Office, images, ZIP, TXT, CSV (max. 20 MB)')}
                </Typography>
              )}
            </Box>

            {uploadError && (
              <Typography variant='body2' color='error'>
                {uploadError}
              </Typography>
            )}
          </DialogContent>
          <DialogActions>
            <Button variant='outlined' color='secondary' onClick={() => setUploadOpen(false)} disabled={submitting}>
              {t('Cancel')}
            </Button>
            <Button variant='contained' type='submit' disabled={submitting}>
              {t('Save')}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Rename Dialog */}
      <Dialog open={Boolean(editingRow)} onClose={() => !submitting && setEditingRow(null)} fullWidth maxWidth='xs'>
        <form onSubmit={handleRenameSubmit}>
          <DialogTitle>{t('Edit name')}</DialogTitle>
          <DialogContent sx={{ pt: '12px !important' }}>
            <TextField
              fullWidth
              required
              label={t('Name')}
              value={editName}
              onChange={e => setEditName(e.target.value)}
              disabled={submitting}
            />
          </DialogContent>
          <DialogActions>
            <Button variant='outlined' color='secondary' onClick={() => setEditingRow(null)} disabled={submitting}>
              {t('Cancel')}
            </Button>
            <Button variant='contained' type='submit' disabled={submitting || !editName.trim()}>
              {t('Save')}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={Boolean(deletingRow)} onClose={() => !submitting && setDeletingRow(null)} fullWidth maxWidth='xs'>
        <DialogTitle>{t('Delete file')}</DialogTitle>
        <DialogContent>
          <Typography variant='body1'>
            {t('Are you sure you want to delete this file?')}
          </Typography>
          {deletingRow && (
            <Typography variant='body2' sx={{ mt: 1, fontWeight: 600 }}>
              {deletingRow.name} ({deletingRow.original_filename})
            </Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button variant='outlined' color='secondary' onClick={() => setDeletingRow(null)} disabled={submitting}>
            {t('Cancel')}
          </Button>
          <Button variant='contained' color='error' onClick={handleDeleteConfirm} disabled={submitting}>
            {t('Delete')}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Preview Dialog */}
      <Dialog open={Boolean(previewState)} onClose={closePreview} fullWidth maxWidth='lg'>
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant='h6' noWrap>
            {previewState?.title}
          </Typography>
          <IconButton size='small' onClick={closePreview}>
            <Icon icon='tabler:x' fontSize={20} />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          {previewState &&
            (previewState.isPdf ? (
              <iframe
                src={previewState.url}
                width='100%'
                height='600px'
                style={{ border: 'none' }}
                title={previewState.title}
              />
            ) : (
              <Box sx={{ display: 'flex', justifyContent: 'center' }}>
                <img
                  src={previewState.url}
                  alt={previewState.title}
                  style={{ maxWidth: '100%', maxHeight: '70vh', objectFit: 'contain' }}
                />
              </Box>
            ))}
        </DialogContent>
      </Dialog>

      {(loading || submitting) && <LoadingDialog />}
    </Card>
  )
}

export default TrainingActionsFilesTab
