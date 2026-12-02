import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import Box from '@mui/material/Box'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import Tooltip from '@mui/material/Tooltip'
import IconButton from '@mui/material/IconButton'
import { DataGrid, GridRenderCellParams, GridSortModel } from 'src/views/components/DataGrid'
import { useTranslation } from 'react-i18next'
import LoadingDialog from 'src/views/components/LoadingDialog'
import { useErrorHandler } from 'src/hooks/useErrorHandler'
import { AuthContext } from 'src/context/AuthContext'
import { getStudentCourses } from 'src/api/api'
import Icon from 'src/@core/components/icon'

// ✅ redux
import { useDispatch, useSelector } from 'react-redux'
import { RootState } from 'src/reducers/types/types'
import { courseActions } from 'src/reducers/courses/CourseReducer'
import { tracingActions } from 'src/reducers/tracings/TracingReducer'

type Props = {
  open: boolean
  studentId: number | null
  active?: boolean
}

const NO_TYPE_KEY = '__NO_TYPE__'

const getTypeChipColor = (typeName?: string | null): 'primary' | 'secondary' | 'info' | 'default' => {
  const normalized = String(typeName ?? '').toLowerCase()
  if (normalized.includes('cfa')) return 'info'
  if (normalized.includes('privad')) return 'secondary'
  if (normalized.includes('bonific')) return 'primary'

  return 'default'
}

const getStatusChipColor = (
  statusName?: string | null,
  statusId?: number | string | null
): 'success' | 'warning' | 'error' | 'default' => {
  const normalized = String(statusName ?? '').toLowerCase()
  if (normalized.includes('implant') || normalized.includes('finaliz') || normalized.includes('complet')) {
    return 'success'
  }
  if (normalized.includes('pend') || normalized.includes('curso') || normalized.includes('progres')) {
    return 'warning'
  }
  if (normalized.includes('anul') || normalized.includes('cancel') || normalized.includes('baja')) {
    return 'error'
  }
  if (Number(statusId) === 1) return 'success'

  return 'default'
}

const compareIsoDates = (a: unknown, b: unknown) => String(a ?? '').localeCompare(String(b ?? ''))

const StudentsCoursesTable = ({ open, studentId, active = true }: Props) => {
  const { t } = useTranslation()
  const dispatch = useDispatch()
  const { handleError } = useErrorHandler()
  const { logout } = useContext(AuthContext)

  const userPermissions = useSelector((state: RootState) => state.auth.permissions) as string[]
  const canViewCourses = Array.isArray(userPermissions) && userPermissions.includes('read.courses')
  const canViewTracings = Array.isArray(userPermissions) && userPermissions.includes('read.tracings')

  // ✅ refs para no meter funciones inestables en deps
  const handleErrorRef = useRef(handleError)
  const logoutRef = useRef(logout)
  useEffect(() => {
    handleErrorRef.current = handleError
  }, [handleError])
  useEffect(() => {
    logoutRef.current = logout
  }, [logout])

  const columns = useMemo(
    () => [
      {
        flex: 0.28,
        minWidth: 220,
        field: 'name',
        headerName: t('Course'),
        headerAlign: 'center',
        renderCell: (params: GridRenderCellParams) => (
          <Tooltip title={params.row?.name ?? params.row?.course_name ?? ''} placement='top'>
            <Typography noWrap variant='body2' sx={{ fontWeight: 600 }}>
              {params.row?.name ?? params.row?.course_name ?? ''}
            </Typography>
          </Tooltip>
        )
      },
      {
        flex: 0.13,
        minWidth: 130,
        field: 'course_type_name',
        headerName: t('Type'),
        headerAlign: 'center',
        align: 'center',
        renderCell: (params: GridRenderCellParams) => {
          const label = params.row?.course_type_name ?? params.row?.course_type?.name ?? ''
          if (!label) return <Typography variant='body2'>-</Typography>

          return <Chip label={label} color={getTypeChipColor(label)} variant='outlined' size='small' sx={{ fontWeight: 600 }} />
        }
      },
      {
        flex: 0.13,
        minWidth: 130,
        field: 'course_status_name',
        headerName: t('Status'),
        headerAlign: 'center',
        align: 'center',
        renderCell: (params: GridRenderCellParams) => {
          const label =
            params.row?.course_status_name ??
            params.row?.course_status?.name ??
            (Number(params.row?.course_status_id) === 1 ? t('Implanted') : '')
          if (!label) return <Typography variant='body2'>-</Typography>

          return (
            <Chip
              label={label}
              color={getStatusChipColor(label, params.row?.course_status_id)}
              variant='filled'
              size='small'
              sx={{ fontWeight: 600 }}
            />
          )
        }
      },
      {
        flex: 0.18,
        minWidth: 160,
        field: 'company_name',
        headerName: t('Company'),
        headerAlign: 'center',
        renderCell: (params: GridRenderCellParams) => (
          <Tooltip title={params.row?.company_name ?? ''} placement='top'>
            <Typography noWrap variant='body2'>
              {params.row?.company_name ?? '-'}
            </Typography>
          </Tooltip>
        )
      },
      {
        flex: 0.16,
        minWidth: 150,
        field: 'teacher_name',
        headerName: t('Teacher'),
        headerAlign: 'center',
        renderCell: (params: GridRenderCellParams) => (
          <Tooltip title={params.row?.teacher_name ?? ''} placement='top'>
            <Typography noWrap variant='body2'>
              {params.row?.teacher_name ?? '-'}
            </Typography>
          </Tooltip>
        )
      },
      {
        flex: 0.11,
        minWidth: 110,
        field: 'beginning',
        headerName: t('Beginning'),
        headerAlign: 'center',
        align: 'center',
        sortComparator: (_v1: any, _v2: any, param1: any, param2: any) =>
          compareIsoDates(param1.api.getRow(param1.id)?.beginning_raw ?? param1.value, param2.api.getRow(param2.id)?.beginning_raw ?? param2.value),
        renderCell: (params: GridRenderCellParams) => (
          <Typography variant='body2'>{params.row?.beginning ?? params.row?.start_date ?? ''}</Typography>
        )
      },
      {
        flex: 0.11,
        minWidth: 110,
        field: 'end',
        headerName: t('End'),
        headerAlign: 'center',
        align: 'center',
        sortComparator: (_v1: any, _v2: any, param1: any, param2: any) =>
          compareIsoDates(param1.api.getRow(param1.id)?.end_raw ?? param1.value, param2.api.getRow(param2.id)?.end_raw ?? param2.value),
        renderCell: (params: GridRenderCellParams) => (
          <Typography variant='body2'>{params.row?.end ?? params.row?.end_date ?? ''}</Typography>
        )
      },
      {
        flex: 0.1,
        minWidth: 100,
        field: 'actions',
        headerName: t('Actions'),
        headerAlign: 'center',
        align: 'center',
        sortable: false,
        renderCell: (params: GridRenderCellParams) => {
          const courseIdFromRow = params.row?.course_id ?? params.row?.courseId ?? params.row?.id ?? params.row?.value
          const tracingIdFromRow = params.row?.tracing_id ?? params.row?.tracingId ?? null

          return (
            <Stack direction='row' spacing={0.5} justifyContent='center'>
              {canViewCourses && (
                <Tooltip title={t('View')} placement='top'>
                  <IconButton
                    size='small'
                    onClick={e => {
                      e.stopPropagation()
                      const id = Number(courseIdFromRow)
                      if (!id) return

                      dispatch(courseActions.setId(id))
                      dispatch(courseActions.openModal({ mode: 'view' }))
                    }}
                  >
                    <Icon icon='tabler:eye' fontSize={20} />
                  </IconButton>
                </Tooltip>
              )}

              {canViewTracings && tracingIdFromRow && (
                <Tooltip title={t('Tracing')} placement='top'>
                  <IconButton
                    size='small'
                    onClick={e => {
                      e.stopPropagation()
                      const tracingId = Number(tracingIdFromRow)
                      if (!tracingId) return

                      dispatch(tracingActions.setId(tracingId))
                      dispatch(tracingActions.openModal({ mode: 'view', tracingId }))
                    }}
                  >
                    <Icon icon='tabler:clipboard-text' fontSize={20} />
                  </IconButton>
                </Tooltip>
              )}
            </Stack>
          )
        }
      }
    ],
    [t, canViewCourses, canViewTracings, dispatch]
  )

  const [rows, setRows] = useState<any[]>([])
  const [selectedType, setSelectedType] = useState<string>('ALL')
  const [loading, setLoading] = useState(false)

  const [paginationModel, setPaginationModel] = useState({ page: 0, pageSize: 10 })
  const [sortModel, setSortModel] = useState<GridSortModel>([{ field: 'beginning', sort: 'desc' }])

  // ✅ para ignorar respuestas viejas si cambias rápido de tab/página
  const reqIdRef = useRef(0)

  const fetchCourses = useCallback(async () => {
    if (!open || !active || !studentId) return

    const myReqId = ++reqIdRef.current
    setLoading(true)

    try {
      const res = await getStudentCourses(studentId, {})

      if (myReqId !== reqIdRef.current) return

      setRows(res.data?.data?.registrations ?? res.data?.data?.courses ?? [])
    } catch (error) {
      if (myReqId === reqIdRef.current) {
        handleErrorRef.current(error, logoutRef.current)
      }
    } finally {
      if (myReqId === reqIdRef.current) setLoading(false)
    }
  }, [open, active, studentId])

  useEffect(() => {
    fetchCourses()
  }, [fetchCourses])

  useEffect(() => {
    if (!open || !studentId) return
    setSelectedType('ALL')
    setPaginationModel(prev => (prev.page === 0 ? prev : { ...prev, page: 0 }))
  }, [open, studentId])

  const typeOptions = useMemo(() => {
    const counts = new Map<string, number>()
    rows.forEach(row => {
      const rawType = String(row?.course_type_name ?? row?.course_type?.name ?? '').trim()
      const key = rawType || NO_TYPE_KEY
      counts.set(key, (counts.get(key) ?? 0) + 1)
    })

    return Array.from(counts.entries()).map(([key, count]) => ({
      key,
      label: key === NO_TYPE_KEY ? t('No type') : key,
      count
    }))
  }, [rows, t])

  const filteredRows = useMemo(() => {
    if (selectedType === 'ALL') return rows

    return rows.filter(row => {
      const rawType = String(row?.course_type_name ?? row?.course_type?.name ?? '').trim()
      const key = rawType || NO_TYPE_KEY

      return key === selectedType
    })
  }, [rows, selectedType])

  return (
    <Card>
      <CardContent>
        {rows.length > 0 && (
          <Stack direction='row' spacing={1} flexWrap='wrap' useFlexGap sx={{ mb: 3 }}>
            <Chip
              label={`${t('All')} (${rows.length})`}
              color={selectedType === 'ALL' ? 'primary' : 'default'}
              variant={selectedType === 'ALL' ? 'filled' : 'outlined'}
              onClick={() => {
                setSelectedType('ALL')
                setPaginationModel(prev => ({ ...prev, page: 0 }))
              }}
            />
            {typeOptions.map(opt => (
              <Chip
                key={opt.key}
                label={`${opt.label} (${opt.count})`}
                color={selectedType === opt.key ? 'primary' : 'default'}
                variant={selectedType === opt.key ? 'filled' : 'outlined'}
                onClick={() => {
                  setSelectedType(opt.key)
                  setPaginationModel(prev => ({ ...prev, page: 0 }))
                }}
              />
            ))}
          </Stack>
        )}

        <Box sx={{ height: '60vh', width: '100%' }}>
          <DataGrid
            disableColumnFilter
            disableRowSelectionOnClick
            rows={filteredRows}
            columns={columns}
            loading={loading}
            paginationMode='client'
            sortingMode='client'
            pageSizeOptions={[10, 25, 50, 100]}
            paginationModel={paginationModel}
            onPaginationModelChange={model => {
              setPaginationModel(prev => (prev.page === model.page && prev.pageSize === model.pageSize ? prev : model))
            }}
            sortModel={sortModel}
            onSortModelChange={model => {
              const next = model?.length ? model : [{ field: 'beginning', sort: 'desc' }]
              setSortModel(prev => {
                const p0 = prev?.[0]
                const n0 = next?.[0]
                if (p0?.field === n0?.field && p0?.sort === n0?.sort) return prev

                return next
              })
            }}

            // ✅ importante: id único por fila (registration)
            getRowId={row => row.registration_id ?? row.id ?? `${row.course_id}-${row.student_id}-${row.beginning}`}
          />
        </Box>
      </CardContent>

      {loading && <LoadingDialog />}
    </Card>
  )
}

export default StudentsCoursesTable
