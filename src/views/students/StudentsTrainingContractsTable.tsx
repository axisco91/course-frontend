import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import Box from '@mui/material/Box'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import { DataGrid, GridColDef, GridRenderCellParams, GridSortModel } from 'src/views/components/DataGrid'
import { useTranslation } from 'react-i18next'
import LoadingDialog from 'src/views/components/LoadingDialog'
import { useErrorHandler } from 'src/hooks/useErrorHandler'
import { AuthContext } from 'src/context/AuthContext'
import { getTrainingContracts } from 'src/api/api'
import Icon from 'src/@core/components/icon'

import { useDispatch } from 'react-redux'
import { trainingContractActions } from 'src/reducers/trainingContracts/TrainingContractReducer'

type Props = {
  open: boolean
  studentId: number | null
}

type SortType = 'asc' | 'desc' | undefined | null

const STATUS_COLOR_MAP: Record<number, 'default' | 'info' | 'warning' | 'success' | 'error'> = {
  1: 'info', // TRAMITACIÓN
  2: 'warning', // IMPARTICIÓN
  3: 'success', // FINALIZADO
  4: 'error', // BAJA
  5: 'error', // BAJA IT
  6: 'default' // NO FORMALIZADO
}

const StudentsTrainingContractsTable = ({ open, studentId }: Props) => {
  const { t } = useTranslation()
  const dispatch = useDispatch()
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

  const blurActiveElement = () => {
    const el = document.activeElement as HTMLElement | null
    if (el && typeof el.blur === 'function') el.blur()
  }

  const columns = useMemo<GridColDef[]>(
    () => [
      {
        flex: 0.12,
        minWidth: 110,
        field: 'number',
        headerName: t('Number'),
        headerAlign: 'center',
        align: 'center',
        renderCell: (params: GridRenderCellParams) => (
          <Typography variant='body2'>
            {params.row?.number ?? params.row?.contract_number ?? params.row?.id ?? ''}
          </Typography>
        )
      },
      {
        flex: 0.22,
        minWidth: 200,
        field: 'company',
        headerName: t('Company'),
        headerAlign: 'center',
        renderCell: (params: GridRenderCellParams) => {
          const companyName = params.row?.company_name ?? params.row?.company?.name ?? params.row?.company ?? ''

          return (
            <Tooltip title={companyName} placement='top'>
              <Typography noWrap variant='body2' sx={{ fontWeight: 700 }}>
                {companyName}
              </Typography>
            </Tooltip>
          )
        }
      },
      {
        flex: 0.16,
        minWidth: 160,
        field: 'status',
        headerName: t('Status'),
        headerAlign: 'center',
        align: 'center',
        renderCell: (params: GridRenderCellParams) => {
          const statusId =
            params.row?.training_contract_status_id ??
            params.row?.training_contract_status?.id ??
            params.row?.status_id ??
            null

          const statusName =
            params.row?.training_contract_status?.name ??
            params.row?.training_contract_status_name ??
            params.row?.status_name ??
            params.row?.status ??
            '-'

          const color = STATUS_COLOR_MAP[Number(statusId)] ?? 'default'

          return (
            <Chip
              label={statusName}
              color={color}
              size='small'
              sx={{
                fontWeight: 700,
                minWidth: 120,
                textTransform: 'uppercase'
              }}
            />
          )
        }
      },
      {
        flex: 0.15,
        minWidth: 140,
        field: 'contract_type',
        headerName: t('Type'),
        headerAlign: 'center',
        align: 'center',
        renderCell: (params: GridRenderCellParams) => (
          <Typography variant='body2'>{params.row?.contract_type ?? 'Contrato inicial'}</Typography>
        )
      },
      {
        flex: 0.18,
        minWidth: 180,
        field: 'provider',
        headerName: t('Provider'),
        headerAlign: 'center',
        renderCell: (params: GridRenderCellParams) => {
          const providerName = params.row?.provider_name ?? params.row?.provider?.name ?? params.row?.provider ?? ''

          return (
            <Tooltip title={providerName} placement='top'>
              <Typography noWrap variant='body2'>
                {providerName || '-'}
              </Typography>
            </Tooltip>
          )
        }
      },
      {
        flex: 0.13,
        minWidth: 120,
        field: 'start_date',
        headerName: t('Start date'),
        headerAlign: 'center',
        align: 'center',
        renderCell: (params: GridRenderCellParams) => (
          <Typography variant='body2'>
            {(params.row?.start_date ?? params.row?.beginning ?? params.row?.start ?? '').toString().slice(0, 10)}
          </Typography>
        )
      },
      {
        flex: 0.13,
        minWidth: 120,
        field: 'end_date',
        headerName: t('End date'),
        headerAlign: 'center',
        align: 'center',
        renderCell: (params: GridRenderCellParams) => (
          <Typography variant='body2'>
            {(params.row?.end_date ?? params.row?.end ?? params.row?.finish ?? '').toString().slice(0, 10)}
          </Typography>
        )
      },
      {
        flex: 0.1,
        minWidth: 90,
        field: 'actions',
        headerName: t('Actions'),
        headerAlign: 'center',
        align: 'center',
        sortable: false,
        filterable: false,
        disableColumnMenu: true,
        renderCell: (params: GridRenderCellParams) => {
          const id = params.row?.id ?? params.row?.training_contract_id
          if (!id) return null

          return (
            <Tooltip title={t('View')} placement='top'>
              <IconButton
                size='small'
                onClick={e => {
                  e.stopPropagation()
                  blurActiveElement()
                  dispatch(trainingContractActions.setId(Number(id)))
                  dispatch(trainingContractActions.openModal({ mode: 'view', trainingContractId: Number(id) }))
                }}
              >
                <Icon icon='tabler:eye' fontSize={20} />
              </IconButton>
            </Tooltip>
          )
        }
      }
    ],
    [t, dispatch]
  )

  const [rows, setRows] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [sort, setSort] = useState<SortType>('desc')
  const [sortColumn, setSortColumn] = useState('start_date')
  const [paginationModel, setPaginationModel] = useState({ page: 0, pageSize: 10 })
  const [loading, setLoading] = useState(false)

  const reqIdRef = useRef(0)

  const fetchTrainingContracts = useCallback(async () => {
    if (!open || !studentId) return

    const myReqId = ++reqIdRef.current
    setLoading(true)

    try {
      const current = paginationModel.page + 1
      const sortTable = (sort ?? 'desc') === 'asc' ? sortColumn : `-${sortColumn}`

      const res = await getTrainingContracts({
        perPage: paginationModel.pageSize,
        page: current,
        sort: sortTable,
        student: studentId
      })

      if (myReqId !== reqIdRef.current) return

      setTotal(res.data?.data?.meta?.total ?? 0)
      setRows(res.data?.data?.training_contracts ?? res.data?.data?.data ?? [])
    } catch (error) {
      if (myReqId === reqIdRef.current) {
        handleErrorRef.current(error, logoutRef.current)
      }
    } finally {
      if (myReqId === reqIdRef.current) setLoading(false)
    }
  }, [open, studentId, paginationModel.page, paginationModel.pageSize, sort, sortColumn])

  useEffect(() => {
    fetchTrainingContracts()
  }, [fetchTrainingContracts])

  useEffect(() => {
    if (!open || !studentId) return
    setPaginationModel(prev => (prev.page === 0 ? prev : { ...prev, page: 0 }))
  }, [open, studentId])

  const handleSortModel = (model: GridSortModel) => {
    if (!model.length) {
      setSort('desc')
      setSortColumn('start_date')

      return
    }

    setSort(model[0].sort ?? 'desc')
    setSortColumn(model[0].field)
  }

  return (
    <Card>
      <CardContent>
        <Box sx={{ height: '60vh', width: '100%' }}>
          <DataGrid
            disableColumnFilter
            disableRowSelectionOnClick
            rows={rows}
            columns={columns}
            getRowId={row => row.id}
            rowCount={total}
            loading={loading}
            pagination
            paginationMode='server'
            sortingMode='server'
            sortingOrder={['asc', 'desc']}
            pageSizeOptions={[10, 25, 50, 100]}
            paginationModel={paginationModel}
            onPaginationModelChange={model => {
              setPaginationModel(prev => (prev.page === model.page && prev.pageSize === model.pageSize ? prev : model))
            }}
            sortModel={[{ field: sortColumn, sort: sort ?? 'desc' }]}
            onSortModelChange={handleSortModel}
          />
        </Box>
      </CardContent>

      {loading && <LoadingDialog />}
    </Card>
  )
}

export default StudentsTrainingContractsTable
